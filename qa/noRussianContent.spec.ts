import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {test} from 'node:test'

// docs/no-russian-content.md. Reads the words a player can see or search for,
// so it covers the code, the mapped names and the changelog, not the notes.
const root=new URL('../',import.meta.url)
const read=(file:string)=>readFileSync(new URL(file,root),'utf8')
const word=(list:string)=>new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})`,'iu')
const telecomAndAirlines=word('мтс(?!\\p{L})|mts(?!\\p{L})|билайн|beeline|мегафон|megafon|а[эе]рофлот|aeroflot|трансаэро')
const tied=[
  word('старомосков|москв|московс|moscow|росси|росі[йїяює]|русск|russia|кремл|ссср|срср|ussr|погибшим вов'),
  word('санкт-петербург|петербург|новосибирск|екатеринбург|ростов|белгород|краснодар|сочи(?!\\p{L})'),
  word('сбер|sber|втб(?!\\p{L})|vtb|альфа[- ]?банк|газпром|gazprom|лукойл|lukoil|роснефт|rosneft|тнк(?!\\p{L})'),
  telecomAndAirlines,
  word('яндекс|yandex|вконтакте|vkontakte|vk\\.com|одноклассник|mail\\.ru|касперск|kaspersky|навител'),
  word('детский мир|faberlic|спортмастер|sportmaster|глория джинс|gloria jeans|балтика|baltika|русское радио|первый канал'),
  word('оппозиционный блок|опозиційний блок|партия регионов|единая россия|путин|крым|новоросси'),
  word('упц \\(?мп')
]
const offence=(s:string)=>tied.find(re=>re.test(s))
// The war's own name on memorials to its Ukrainian victims.
const allowed=(s:string)=>/російсько-українськ/i.test(s)
// The brief for a player's own assistant states this very rule. Only that sentence is skipped.
const rule='4. Nothing connected with Russia.'

function* sources(dir:string):Generator<string>{
  for(const f of readdirSync(new URL(dir,root),{withFileTypes:true})){
    if(f.isDirectory())yield* sources(dir+f.name+'/')
    else if(/\.(ts|js)$/.test(f.name))yield dir+f.name
  }
}
// String literals only: comments cite sources and explain what was removed.
function literals(code:string){
  const found:string[]=[]
  for(const m of code.matchAll(/\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*|'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)){
    const s=m[1]??m[2]??m[3]
    if(s!==undefined&&!/^https?:/.test(s))found.push(s)
  }
  return found
}
function* names(o:unknown):Generator<string>{
  if(Array.isArray(o))for(const v of o)yield* names(v)
  else if(o&&typeof o==='object')for(const [k,v] of Object.entries(o)){
    if(k==='name'&&typeof v==='string')yield v
    else if(typeof v==='object')yield* names(v)
  }
}

test('the rule catches what was removed and spares ordinary words',()=>{
  for(const s of ['ДЕТСКИЙ МИР','Ощадбанк Росії','Альфа Банк','УПЦ (МП)','Старомосковська вулиця','Москва','Сбербанк России','МТС','АЭРОФЛОТ','СССР','faberlic','ОППОЗИЦИОННЫЙ БЛОК','КРЫМ','Свято-покровський собор УПЦ МП','"Русский трактиръ"'])
    assert.ok(offence(s),s)
  for(const s of ['Київ','Росинка','Весёлый Роджер','КРИТИЙ РИНОК','ВАЗ-2107','Новомосковська вулиця'])
    assert.ok(!offence(s),s)
})

test('no text in the game is tied to Russia',()=>{
  const found:string[]=[]
  for(const file of sources('src/')){
    // Former street names are typed into the search, never shown.
    if(file==='src/addressAliases.ts')continue
    // Source notes of the cafe list name the panorama a sign was read on.
    for(const s of literals(read(file).replace(/\bnote:"[^"]*"/g,'')))if(offence(file==='src/aiAssistants.ts'?s.replace(rule,''):s)&&!allowed(s))found.push(`${file}: ${s.slice(0,90)}`)
  }
  assert.deepEqual(found,[])
})

test('no mapped name or search result is tied to Russia',()=>{
  const found:string[]=[]
  const check=(file:string,s:string)=>{if(offence(s)&&!allowed(s))found.push(`${file}: ${s}`)}
  for(const file of ['data/city.json','data/edgeScenery.json','data/eraRenames.json','data/sobornyiEraTenants.json',...readdirSync(new URL('data/towns/',root)).filter(f=>f.endsWith('.json')).map(f=>'data/towns/'+f)])
    for(const s of names(JSON.parse(read(file))))check(file,s)
  for(const s of Object.values(JSON.parse(read('data/eraTenants.json')).renamed as Record<string,string>))check('data/eraTenants.json',s)
  const index:{streets:[string][];landmarks:[string][]}=JSON.parse(read('data/addresses.json'))
  for(const [s] of [...index.streets,...index.landmarks])check('data/addresses.json',s)
  for(const s of Object.values(JSON.parse(read('data/publicNames.json')) as Record<string,string|null>))if(s)check('data/publicNames.json',s)
  assert.deepEqual(found,[])
})

test('advertising is in Ukrainian',()=>{
  const found:string[]=[]
  for(const file of ['src/sobornyiPrints.ts','src/greetingPrints.ts','src/sobornyiPrints2016.ts','src/roadsidePrints.ts','src/transportPrints.ts','src/stopPrints.ts','src/avenuePosters.ts','src/metalistivPrint.ts'])
    for(const s of literals(read(file)))if(/[ыэёъ]/i.test(s))found.push(`${file}: ${s}`)
  // These window ads share a facade with period shop names. The letter test
  // alone misses even the entire exchange board and bank leaflet.
  const windows=['src/places/sobornyiSeptember.ts','src/poliakShops.ts']
  const adLine=/^(?:обмен валют|престижная|канцелярия|ателье мод|продажа-покупка|банковских|металлов|золото, серебро|продажа монет|бижутерия|шарфы|кошельки)$/iu
  for(const file of windows)for(const s of literals(read(file)))if(adLine.test(s))found.push(`${file}: ${s}`)
  assert.deepEqual(found,[])
})

test('changelog entries do not reintroduce excluded operators or airlines',()=>{
  const found:string[]=[]
  for(const file of readdirSync(new URL('changes/',root))){
    if(!file.endsWith('.md'))continue
    const text=read('changes/'+file)
    if(telecomAndAirlines.test(text))found.push(file)
  }
  assert.deepEqual(found,[])
})
