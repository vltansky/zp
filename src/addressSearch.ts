import {atlasLandmarks} from './atlasLandmarks.ts'
import {decimal,english,placeName,tr} from './i18n.ts'
import {gameClubs} from './gameClubs.ts'
import type {Place,Point} from './types.ts'
import {streetAliases} from './addressAliases.ts'

// Index rows written by data/addresses.py.
type StreetRow=[name:string,x:number,z:number,alternates:string[]]
type AddressRow=[street:number,number:string,x:number,z:number,ref:string,inferred?:1]
type CrossingRow=[a:number,b:number,x:number,z:number]
type LandmarkRow=[name:string,kind:string,x:number,z:number,alternates:string[],ref:string]
export interface AddressData {streets:StreetRow[];addresses:AddressRow[];crossings:CrossingRow[];landmarks:LandmarkRow[]}

export type Category='address'|'street'|'crossing'|'landmark'
export interface Hit {
  category:Category
  label:string
  detail:string
  p:Point
  // The building or landmark to face on arrival.
  target:Point
  score:number
  // The requested house number is not mapped; this is the nearest one.
  approximate?:boolean
  distance?:number
}

// Coarse phonetic key shared by Ukrainian, Russian and Latin spellings:
// Соборний, Соборный and Sobornyi all fold to "soborni"; г, ґ, х, g, h and kh
// merge; doubled letters collapse.
const cyrillic:Record<string,string>={
  а:'a',б:'b',в:'v',г:'h',ґ:'h',д:'d',е:'e',є:'e',ё:'e',ж:'zh',з:'z',и:'i',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',
  н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'c',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'i',ь:'',э:'e',ю:'iu',я:'ia'
}
export function fold(text:string){
  const lower=text.toLowerCase().replace(/[ʼ’'`´]/g,'').normalize('NFKD').replace(/\p{M}/gu,'')
  let out=''
  for(const ch of lower)out+=cyrillic[ch]??ch
  return out.replace(/shch/g,'sch').replace(/kh/g,'h').replace(/g/g,'h').replace(/t[sz]/g,'c')
    .replace(/[yj]/g,'i').replace(/w/g,'v').replace(/x/g,'ks').replace(/q/g,'k').replace(/ph/g,'f')
    .replace(/([a-z])\1+/g,'$1').replace(/[^a-z0-9]+/g,' ').trim()
}

// Street type words and abbreviations, by class. Prefix stripping applies
// to the folded tokens, so 'просп.', 'prosp' and 'пр-т' behave alike.
const typeWords:Record<string,string[]>={
  street:['вулиця','вул','улица','ул','street','st','vulicia','vul','ulica','ulitsa'],
  avenue:['проспект','просп','пр','prospekt','prosp','avenue','ave','av','pr'],
  boulevard:['бульвар','бул','boulevard','blvd','bulvar'],
  square:['площа','площадь','пл','майдан','square','sq','ploshcha','ploshchad','maidan'],
  lane:['провулок','пров','переулок','пер','проулок','lane','provulok','pereulok'],
  passage:['проїзд','проезд','passage'],
  descent:['узвіз','узвоз','спуск','descent','uzviz'],
  highway:['шосе','шоссе','автомагістраль','highway','shose'],
  embankment:['набережна','набережная','наб','embankment'],
}
const typeOf=new Map<string,string>()
for(const [kind,words] of Object.entries(typeWords))for(const w of words)for(const t of fold(w).split(' '))typeOf.set(t,kind)
// 'імені' and 'имени' carry no meaning in a name.
const filler=new Set(['im','imeni','ім','the'].map(fold))

// '152-А', '152 а' and '152a' share a key; '13/13' keeps its slash.
function numberKey(value:string){
  return value.toLowerCase().replace(/[\s-]+/g,'').split(/([/,])/).map(p=>p==='/'||p===','?p:fold(p).replace(/ /g,'')).join('')
}
// Hyphenated abbreviations would otherwise fold into single letters.
// A garden association abbreviation and a conjunction inside a mapped name
// must survive intersection parsing, including when a house number follows.
const streetText=(text:string)=>text.replace(/(^|\s)с\/т(?=\s)/giu,'$1с т')
  .replace(/(Аскольда)\s+та\s+(Діра)/giu,'$1 $2')
const expand=(text:string)=>streetText(text).replace(/(^|[\s.,])б-р(?=[\s.,]|$)/giu,'$1бульвар').replace(/(^|[\s.,])пр-к?т(?=[\s.,]|$)/giu,'$1проспект')

interface Key {tokens:string[];kind?:string}
// A key of the index, with the numbers of its words.
interface Known extends Key {ids:number[]}
const known=(key:Key):Known=>({...key,ids:key.tokens.map(numbered)})
export function nameKey(name:string):Key{
  let kind:string|undefined
  const tokens:string[]=[]
  // parseQuery separates № from its digits. Do the same before NFKD
  // turns a joined number such as №46 into the token “no46”.
  for(const t of fold(expand(name).replace(/№/g,' ')).split(' ')){
    if(!t||filler.has(t)||t.length===1&&!/\d/.test(t))continue
    const k=typeOf.get(t)
    if(k){kind??=k;continue}
    tokens.push(t)
  }
  // In Набережна вулиця the first word names the street.
  if(!tokens.length){
    const words=fold(expand(name)).split(' ')
    if(words.some(t=>typeOf.get(t)==='street')){
      const word=words.find(t=>typeOf.get(t)==='embankment')
      if(word)return {tokens:[word],kind:'street'}
    }
  }
  return {tokens,kind}
}

const endings=['aia','oho','eho','oi','ii','ia','iu','oe','ie','ih','ai','ei','a','i','o','e','u']
const stem=(t:string)=>{
  for(const e of endings)if(t.length-e.length>=4&&t.endsWith(e))return t.slice(0,-e.length)
  return t
}
// Damerau-Levenshtein distance, stopping once it exceeds max. Three rows of
// the table are enough: the current one and the two before it.
let table=[new Int32Array(32),new Int32Array(32),new Int32Array(32)]
function edits(a:string,b:string,max=2){
  if(Math.abs(a.length-b.length)>max)return max+1
  if(b.length>=table[0].length)table=table.map(()=>new Int32Array(2*b.length+1))
  let [older,above,now]=table
  for(let j=0;j<=b.length;j++)above[j]=j
  for(let i=1;i<=a.length;i++){
    let row=Infinity
    const x=a.charCodeAt(i-1),before=i>1?a.charCodeAt(i-2):-1
    now[0]=i
    for(let j=1;j<=b.length;j++){
      const y=b.charCodeAt(j-1)
      let d=Math.min(above[j]+1,now[j-1]+1,above[j-1]+(x===y?0:1))
      if(j>1&&before===y&&x===b.charCodeAt(j-2))d=Math.min(d,older[j-2]+1)
      now[j]=d
      if(d<row)row=d
    }
    if(row>max)return max+1
    const free=older
    older=above;above=now;now=free
  }
  return above[b.length]
}
function similarity(q:string,k:string){
  if(q===k)return 1
  // Every rule below keeps the first letter: typos rarely hit it, and without
  // this Sobornyi would also match Моторний.
  if(q[0]!==k[0])return 0
  const digits=/\d/.test(q)||/\d/.test(k)
  if(digits)return k.startsWith(q)&&/^\d+$/.test(q)&&!/^\d+$/.test(k)?.9:0
  if(k.startsWith(q))return q.length<2?0:.7+.25*q.length/k.length
  if(q.length>=4&&stem(q)===stem(k))return .92
  if(k.length>=4&&q.startsWith(k))return .8
  const short=Math.min(q.length,k.length)
  if(short>=4){
    const d=edits(q,k)
    if(d<=1)return .8
    if(d<=2&&short>=7)return .7
  }
  // A typo inside a word still being typed.
  if(q.length>=5&&edits(q,k.slice(0,q.length),1)<=1)return .66
  return 0
}
// Every query word must match some word of the name. Unmatched name words
// lower the score slightly, so 'Шевченка' prefers 'бульвар Шевченка' over
// 'вулиця Тараса Шевченка' only on type or distance.
// The names share a small vocabulary, and a search asks about each word for
// every name. Number the words of the names once and remember the answers for
// the last words of the player.
const vocabulary=new Map<string,number>(),words:string[]=[]
const answers=new Map<string,number[]>()
function numbered(token:string){
  let id=vocabulary.get(token)
  if(id===undefined){id=words.length;vocabulary.set(token,id);words.push(token)}
  return id
}
function answersTo(q:string){
  let known=answers.get(q)
  if(!known){
    if(answers.size>=16)answers.clear()
    answers.set(q,known=[])
  }
  for(let i=known.length;i<words.length;i++)known.push(similarity(q,words[i]))
  return known
}
export function matchKey(query:string[],key:string[]){
  const ids=key.map(numbered)
  return matchWords(query.map(answersTo),ids)
}
// Rows of answers for the words asked, and the numbers of a name's words.
function matchWords(asked:number[][],key:number[]){
  if(!asked.length||!key.length)return 0
  let sum=0,used=0,distinct=0
  for(const known of asked){
    let best=0,at=-1
    for(let i=0;i<key.length;i++){
      let s=known[key[i]]
      if(used&1<<i)s*=.9
      if(s>best){best=s;at=i}
    }
    if(best<.6)return 0
    if(!(used&1<<at)){used|=1<<at;distinct++}
    sum+=best
  }
  return sum/asked.length*(.86+.14*distinct/key.length)
}

interface Street {name:string;p:Point;keys:Known[];kind?:string;group:number;addresses:Map<string,Address[]>}
interface Address {ref:string;number:string;key:string;p:Point;inferred:boolean;street:number}
// A curated place also answers to its street address, at a lower weight.
interface Landmark {name:string;kind:string;p:Point;target:Point;keys:Known[];weak:Known[];detail:string}
export interface Query {text:string;kind?:string;tokens:string[];number?:string;parts?:Query[]}

export function parseQuery(text:string):Query{
  // House numbers like 13/13 keep their slash. Any other slash, '&', '+'
  // or the words 'перехрестя', 'угол', 'and' join two streets.
  const guarded=streetText(text).replace(/(\d(?:\s*-?\s*[a-zа-яіїєґ])?)\s*\/\s*(\d)/giu,'$1⁄$2')
  const pieces=guarded.split(/\s*(?:[/&+×]|\s(?:x|х|та|and|угол|ріг|кут|перехрестя|перекресток)\s)\s*/iu).map(s=>s.trim()).filter(Boolean)
  if(pieces.length>=2)return {text,tokens:[],parts:pieces.slice(0,2).map(parseQuery)}
  // Some mapped detached houses carry comma-separated numbers (e.g. 12,3).
  // Keep that separator distinct from both a street comma and house 123.
  const raw=guarded.replace(/⁄/g,'/').replace(/[,.;:№#"«»()]/g,(mark,i,s)=>
    mark===','&&/\d/.test(s[i-1])&&/\d/.test(s[i+1])?',':' ').split(/\s+/).filter(Boolean)
  // The house number is the tail from the last word that starts with a
  // digit, if only short or numbered parts follow: '152 а', '4 кв36',
  // '32-А к52'. '8 Березня' and '55-ї бригади' stay in the name.
  let number:string|undefined
  for(let i=raw.length-1;i>0;i--){
    if(!/^\d/.test(raw[i]))continue
    if(raw.slice(i+1).every(t=>t.length<=2||/\d/.test(t)))number=raw.splice(i).join(' ')
    break
  }
  const {tokens,kind}=nameKey(raw.join(' '))
  return {text,kind,tokens,number:number&&numberKey(number)}
}

const leading=(n:string)=>parseInt(n,10)

// An English player may type the English name of a landmark.
const spoken=(name:string)=>english?[name,placeName(name)]:[name]

export class AddressIndex {
  streets:Street[]=[]
  landmarks:Landmark[]=[]
  crossings:{a:number;b:number;p:Point}[]=[]
  addressCount=0
  constructor(data:AddressData,places:Place[]=[]){
    const aliases=new Map<string,string[]>()
    for(const [current,...old] of streetAliases)aliases.set(current,old)
    // Entries whose own name is an alias of a nearby street (an OSM way still
    // tagged with the old or Russian name) join that street's group. The
    // type must agree when both names carry one, and the street must lie
    // within 1.5 km, so a namesake in another district stays separate.
    const owners=new Map<string,number[]>()
    data.streets.forEach(([name],i)=>{
      for(const n of aliases.has(name)?[name,...aliases.get(name)!]:[]){
        const k=nameKey(n).tokens.join(' ')
        owners.set(k,[...owners.get(k)??[],i])
      }
    })
    const near=(i:number,j:number)=>Math.hypot(data.streets[i][1]-data.streets[j][1],data.streets[i][2]-data.streets[j][2])<1500
    const groupOf=(i:number)=>{
      const [name]=data.streets[i],{tokens,kind}=nameKey(name)
      if(aliases.has(name)){
        // Runs of one aliased street share the first run's list.
        return data.streets.findIndex(([n])=>n===name)
      }
      const candidates=(owners.get(tokens.join(' '))??[]).filter(j=>near(i,j)&&compatible(kind,data.streets[j][0],name))
      return candidates[0]??i
    }
    this.streets=data.streets.map(([name,x,z,alts],i)=>{
      const own=nameKey(name)
      const keys=[own,...[...alts,...aliases.get(name)??[]].map(nameKey)].filter(k=>k.tokens.length)
      for(const k of keys)k.kind??=own.kind
      return {name,p:[x,z],keys:keys.map(known),kind:own.kind,group:groupOf(i),addresses:new Map()}
    })
    // A group shares one address list, so 'Маяковського 22' and
    // 'Примаченко 14' are both found from either name.
    for(const [s,number,x,z,ref,inferred] of data.addresses){
      const street=this.streets[this.streets[s].group]
      const key=numberKey(number)
      const list=street.addresses.get(key)??[]
      list.push({ref,number,key,p:[x,z],inferred:!!inferred,street:s})
      street.addresses.set(key,list)
      this.addressCount++
    }
    this.crossings=data.crossings.map(([a,b,x,z])=>({a,b,p:[x,z]}))
    this.landmarks=data.landmarks.map(([name,kind,x,z,alts])=>({name,kind,p:[x,z],target:[x,z],keys:[...spoken(name),...alts].map(nameKey).filter(k=>k.tokens.length).map(known),weak:[],detail:landmarkKinds[kind]??'Орієнтир'}))
    for(const {name,p,detail,aliases} of atlasLandmarks){
      this.landmarks.push({name,kind:'landmark',p,target:p,detail,
        keys:[...spoken(name),...aliases].map(n=>known(nameKey(n))),weak:[]})
    }
    // District nicknames give a road destination, never a house number.
    // Reuse the indexed street point so the route ends on a known road.
    for(const [name,street,...aliases] of [
      ['Осипенківський мікрорайон','вулиця Руставі','Осипенківський','Осіпок','Осипок'],
      ['Бородинський мікрорайон','вулиця Петра Сагайдачного','Бородинський','Бородок'],
      ['Південний мікрорайон','Новокузнецька вулиця','Піски','Пески','Pisky','Peski'],
      ['Хортицький район','проспект Ювілейний','Бабурка','Baburka'],
      ['Верхня Хортиця','вулиця Тараса Бульби','Верхняя Хортица','Verkhnia Khortytsia'],
      ['Павло-Кічкас','вулиця Історична','Pavlo-Kichkas'],
    ]){
      const p=this.streets.find(s=>s.name===street)?.p
      if(p)this.landmarks.push({name,kind:'district',p,target:p,detail:street,
        keys:[...spoken(name),...aliases].map(n=>known(nameKey(n))),weak:[]})
    }
    for(const {name:club,p,detail} of gameClubs){
      const name=`Ігротека «${club}»`
      this.landmarks.push({name,kind:'club',p,target:p,detail,
        keys:[club,name,`Комп’ютерний клуб ${club}`].map(n=>known(nameKey(n))),weak:[]})
    }
    for(const p of places)this.landmarks.push({name:p.name,kind:'place',p:p.p,target:p.target,keys:spoken(p.name).map(nameKey).filter(k=>k.tokens.length).map(known),weak:[known(nameKey(p.current))],detail:p.current})
  }
  // Streets that match, for the last few names asked about. Typing a house
  // number repeats the same street name with every key.
  private asked=new Map<string,ReadonlyMap<number,number>>()
  private labels=new Map<string,string>()
  private streetScores(q:Query){
    const name=q.tokens.join(' ')+'|'+(q.kind??''),known=this.asked.get(name)
    if(known)return known
    const scores=new Map<number,number>()
    if(this.asked.size>=8)this.asked.clear()
    this.asked.set(name,scores)
    const asked=q.tokens.map(answersTo)
    this.streets.forEach((s,i)=>{
      let best=0
      for(const k of s.keys){
        let v=matchWords(asked,k.ids)
        if(v&&q.kind)v+=q.kind===k.kind?.06:-.1
        // A current street name wins a tie with an alias in another district.
        if(k===s.keys[0]&&v>=1)v+=.001
        best=Math.max(best,v)
      }
      if(best>=.6)scores.set(i,best)
    })
    return scores as ReadonlyMap<number,number>
  }
  private folded(label:string){
    let key=this.labels.get(label)
    if(key===undefined)this.labels.set(label,key=fold(label))
    return key
  }
  search(text:string,from?:Point,limit=8):Hit[]{
    const q=parseQuery(text),hits:Hit[]=[]
    if(q.parts)this.crossingHits(q.parts,hits)
    else if(q.tokens.length){
      const scores=this.streetScores(q)
      if(q.number)this.addressHits(q.number,scores,(a,street,score,approximate)=>hits.push({
        category:'address',label:this.streets[a.street].name+', '+a.number,
        detail:(approximate?'Найближчий нанесений номер':a.inferred?'Вулицю визначено за сусідніми будинками':'Будинок')+aliasNote(this.streets[a.street],street),
        p:a.p,target:a.p,score,approximate}))
      // Without a number the street itself is a destination.
      for(const [i,score] of scores){
        const s=this.streets[i]
        hits.push({category:'street',label:s.name,detail:streetDetail(s,this.streets),p:s.p,target:s.p,score:score*(q.number?.82:1)})
      }
      // With a number, a landmark must carry it too ('Гімназія 50', 'Правди 6').
      const asked=(q.number?[...q.tokens,q.number]:q.tokens).map(answersTo)
      for(const l of this.landmarks){
        let best=0
        for(const k of l.keys)best=Math.max(best,matchWords(asked,k.ids))
        for(const k of l.weak)best=Math.max(best,matchWords(asked,k.ids)*.85)
        if(best>=.6)hits.push({category:'landmark',label:l.name,detail:l.detail,p:l.p,target:l.target,score:best*(l.kind==='place'?1.04:l.kind==='building'?.94:.98)})
      }
    }
    for(const h of hits)if(from)h.distance=Math.hypot(h.p[0]-from[0],h.p[1]-from[1])
    // Equal text scores fall back to the nearer destination.
    hits.sort((a,b)=>b.score-a.score||(a.distance??0)-(b.distance??0))
    const seen=new Set<string>(),out:Hit[]=[]
    for(const h of hits){
      // A square is often a street, a landmark and a curated place at once.
      // Runs of one street show once, nearest first.
      if(h.category==='address'&&out.some(a=>a.category==='address'&&this.folded(a.label)===this.folded(h.label)&&Math.hypot(a.p[0]-h.p[0],a.p[1]-h.p[1])<30))continue
      const key=this.folded(h.label)+(h.category==='street'?'':'|'+Math.round(h.p[0]/150)+','+Math.round(h.p[1]/150))
      if(h.category!=='address'&&seen.has(key))continue
      seen.add(key);out.push(h)
      if(out.length>=limit)break
    }
    if(english)for(const h of out){h.label=placeName(h.label);h.detail=placeName(h.detail)}
    return out
  }
  // Navigation consolidates nearby equivalent labels. Inspection needs
  // both OSM records, including separate nodes and ways at one address.
  addressRecords(text:string){
    const q=parseQuery(text)
    const rows:{ref:string;score:number;nearby:boolean}[]=[]
    if(q.number&&q.tokens.length)this.addressHits(q.number,this.streetScores(q),(a,_,score)=>{
      rows.push({ref:a.ref,score,nearby:a.key!==q.number})
    })
    return rows.sort((a,b)=>b.score-a.score)
  }
  private addressHits(number:string,scores:ReadonlyMap<number,number>,emit:(a:Address,street:Street,score:number,approximate:boolean)=>void){
    const groups=new Map<number,number>()
    for(const [i,score] of scores){
      const g=this.streets[i].group
      groups.set(g,Math.max(groups.get(g)??0,score))
    }
    for(const [g,score] of groups){
      const street=this.streets[g]
      const exact=street.addresses.get(number)
      const push=(a:Address,bonus:number,approximate=false)=>emit(a,street,score+bonus,approximate)
      if(exact){for(const a of exact)push(a,.3);continue}
      // '152' also offers 152-А; a missing number offers its nearest
      // mapped neighbours on the same side of the street.
      const n=leading(number),all=[...street.addresses.values()].flat()
      const letters=all.filter(a=>leading(a.key)===n)
      if(letters.length){for(const a of letters)push(a,.2);continue}
      if(Number.isNaN(n))continue
      const near=all.filter(a=>!Number.isNaN(leading(a.key))).sort((a,b)=>
        Math.abs(leading(a.key)-n)+(leading(a.key)%2===n%2?0:.5)-Math.abs(leading(b.key)-n)-(leading(b.key)%2===n%2?0:.5))
      for(const a of near.slice(0,2))push(a,-Math.min(.06,Math.abs(leading(a.key)-n)*.003),true)
    }
  }
  private crossingHits(parts:Query[],hits:Hit[]){
    const [a,b]=parts.map(p=>this.streetScores(p))
    const byGroup=(scores:ReadonlyMap<number,number>)=>{
      const best=new Map<number,number>()
      for(const [i,score] of scores)best.set(this.streets[i].group,Math.max(best.get(this.streets[i].group)??0,score))
      return best
    }
    const first=byGroup(a),second=byGroup(b),at=(scores:Map<number,number>,i:number)=>scores.get(this.streets[i].group)??0
    for(const c of this.crossings){
      const forward=Math.min(at(first,c.a),at(second,c.b)),back=Math.min(at(first,c.b),at(second,c.a))
      const score=Math.max(forward,back)
      if(score<.6)continue
      const [from,to]=forward>=back?[c.a,c.b]:[c.b,c.a]
      hits.push({category:'crossing',label:shortName(this.streets[from].name)+' / '+shortName(this.streets[to].name),detail:'Перехрестя',p:c.p,target:c.p,score:score+.2})
    }
  }
}

const landmarkKinds:Record<string,string>={
  park:'Парк',garden:'Сквер',square:'Площа',memorial:'Пам’ятний знак',monument:'Пам’ятник',school:'Школа',university:'Університет',
  college:'Коледж',hospital:'Лікарня',clinic:'Поліклініка',theatre:'Театр',cinema:'Кінотеатр',museum:'Музей',hotel:'Готель',
  place_of_worship:'Храм',stadium:'Стадіон',station:'Вокзал',halt:'Зупинка поїзда',bus_station:'Автостанція',mall:'Торговий центр',
  department_store:'Універмаг',marketplace:'Ринок',townhall:'Адміністрація',library:'Бібліотека',post_office:'Пошта',
  attraction:'Пам’ятка',artwork:'Мистецький об’єкт',viewpoint:'Оглядовий майданчик',beach:'Пляж',islet:'Острів',island:'Острів',
  zoo:'Зоопарк',kindergarten:'Дитячий садок',sports_centre:'Спорткомплекс',building:'Будівля',police:'Поліція',
  courthouse:'Суд',arts_centre:'Центр мистецтв',community_centre:'Будинок культури',archaeological_site:'Археологічна пам’ятка',
}
// An entry named like an alias joins only if its type matches that alias
// (or either side has no type word).
function compatible(kind:string|undefined,owner:string,name:string){
  if(!kind)return true
  const tokens=nameKey(name).tokens.join(' ')
  return [owner,...streetAliases.find(a=>a[0]===owner)?.slice(1)??[]].some(n=>{
    const k=nameKey(n)
    return k.tokens.join(' ')===tokens&&(!k.kind||k.kind===kind)
  })
}
const kindLabels:Record<string,string>={street:'Вулиця',avenue:'Проспект',boulevard:'Бульвар',square:'Площа',lane:'Провулок',passage:'Проїзд',descent:'Узвіз',highway:'Шосе',embankment:'Набережна'}
const shortName=(name:string)=>name.replace(/^(вулиця|проспект|бульвар|площа|провулок|проїзд|майдан)\s+|\s+(вулиця|проспект|бульвар|площа|провулок|узвіз|шосе)$/u,'')
function aliasNote(own:Street,group:Street){
  return own===group?'':' · '+group.name
}
function streetDetail(s:Street,all:Street[]){
  const old=all[s.group]!==s&&all[s.group].name!==s.name?' · '+all[s.group].name:''
  return (kindLabels[s.kind??'']??'Вулиця')+old
}

export function formatDistance(m:number){
  return m<950?Math.round(m/10)*10+tr(' м'):decimal((m/1000).toFixed(m<9500?1:0))+tr(' км')
}
