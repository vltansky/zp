import start from './enStart.ts'
import {telemetry} from './telemetry.ts'

// The game speaks Ukrainian and English. Ukrainian text stays in the code, and
// tr() finds its English line in en.ts. Without a line the player still reads
// the original. The language is fixed when the page loads, so constants may
// call tr() too, and the menu switches by opening the same spot again.
// Signs and advertisements inside the city stay as they were in 2016.
export type Language='uk'|'en'
// previewClient.js chooses before the first paint and marks the page.
// Workers and tests have no page to read. They stay with the original.
const language:Language=globalThis.document?.documentElement?.lang==='en'?'en':'uk'
export const english=language==='en'
export const locale=english?'en-GB':'uk-UA'

const words=new Map<string,string>()
const known=new Map<string,string>()
export function addWords(more:Readonly<Record<string,string>>){
  for(const key in more)words.set(key,more[key])
  known.clear()
}
if(english)addWords(start)

// A joined sentence carries separators at the ends of its parts: ' · рекорд '.
const edges=/^([\s·,.:→]*)(.*?)([\s·,:→]*)$/su
function find(text:string){
  const whole=words.get(text)
  if(whole!==undefined)return whole
  const [,before,core,after]=edges.exec(text)!
  const inner=words.get(core)
  return inner===undefined?undefined:before+inner+after
}
/** The player's language for a text of the interface. */
export function tr(text:string){
  if(!english)return text
  let done=known.get(text)
  if(done===undefined)known.set(text,done=find(text)??text)
  return done
}
/** 1,5 in Ukrainian, 1.5 in English. */
export const decimal=(text:string)=>english?text:text.replace('.',',')

// The Ukrainian national romanization of 2010, as on road signs and in passports,
// with the Russian letters some mapped names still carry.
const letters:Record<string,string>={
  а:'a',б:'b',в:'v',г:'h',ґ:'g',д:'d',е:'e',є:'ie',ё:'io',ж:'zh',з:'z',и:'y',і:'i',ї:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',
  р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'iu',я:'ia'
}
const opening:Record<string,string>={є:'ye',ї:'yi',й:'y',ю:'yu',я:'ya',ё:'yo'}
function romanize(text:string){
  return text.replace(/(^|[\s(])[«"„]/g,'$1“').replace(/[»"]/g,'”').replace(/[\p{L}’'ʼ]+/gu,word=>{
    if(!/[а-яёіїєґ]/iu.test(word))return word
    const plain=word.replace(/[’'ʼ]/g,''),shout=plain.length>1&&plain===plain.toUpperCase()
    let out=''
    for(let i=0;i<plain.length;i++){
      const small=plain[i].toLowerCase()
      const part=small==='г'&&plain[i-1]?.toLowerCase()==='з'?'gh':(i===0?opening[small]:undefined)??letters[small]??plain[i]
      out+=plain[i]===small?part:shout?part.toUpperCase():part.charAt(0).toUpperCase()+part.slice(1)
    }
    return out
  })
}
const kinds:[RegExp,string][]=[
  [/^(?:вулиця|вул\.?|улица|ул\.?)$/iu,'Street'],[/^(?:проспект|просп\.?|пр\.|пр-т\.?)$/iu,'Avenue'],[/^(?:бульвар|б-р|бульв\.?|бул\.?)$/iu,'Boulevard'],
  [/^(?:площа|майдан|пл\.)$/iu,'Square'],[/^(?:провулок|пров\.?)$/iu,'Lane'],[/^проїзд$/iu,'Passage'],[/^узвіз$/iu,'Descent'],
  [/^шосе$/iu,'Highway'],[/^набережна$/iu,'Embankment'],[/^парк$/iu,'Park'],[/^сквер$/iu,'Garden'],[/^ринок$/iu,'Market'],[/^пляж$/iu,'Beach'],
  [/^(?:гімназія|запорізька гімназія)$/iu,'Gymnasium'],[/^(?:школа|зош|запорізька зош)$/iu,'School'],[/^(?:дитячий садок|дитсадок)$/iu,'Kindergarten']
]
const kindOf=(word:string)=>kinds.find(([pattern])=>pattern.test(word))?.[1]
function named(text:string):string{
  const whole=find(text)
  if(whole!==undefined)return whole
  if(/^ріг /iu.test(text))return 'corner of '+named(text.slice(4))
  const parts=text.split(/,\s+/)
  if(parts.length>1){
    const [first,...rest]=parts.map(part=>/^\d/.test(part)?romanize(part):named(part))
    // «вул. Рекордна, 41» is 41 Rekordna Street.
    const words=parts[0].split(/\s+/)
    if(/^\d\S*$/.test(rest[0])&&(kindOf(words[0])||kindOf(words.at(-1)!)))
      return [rest[0]+' '+first,...rest.slice(1)].join(', ')
    return [first,...rest].join(', ')
  }
  const numbered=/^(.+?)\s*(?:№|N[º°])\s*(\d.*)$/iu.exec(text)
  if(numbered)return (kindOf(numbered[1])??named(numbered[1]))+' No. '+romanize(numbered[2])
  const first=/^(\S+)\s+(.+)$/su.exec(text),last=/^(.+)\s+(\S+)$/su.exec(text)
  // «Набережна вулиця» is a street, so the word at the end is asked first.
  const tail=last&&kindOf(last[2]),head=first&&kindOf(first[1])
  if(tail)return romanize(last[1])+' '+tail
  if(head)return romanize(first[2].replace(/^(?:ім\.|імені)\s*/iu,''))+' '+head
  return romanize(text)
}
const placed=new Map<string,string>()
/** A street, stop or landmark for the player: the known English name, or the name in Latin letters. */
export function placeName(text:string){
  if(!english||!/[а-яёіїєґ]/iu.test(text))return text
  let done=placed.get(text)
  if(done===undefined)placed.set(text,done=find(text)??text.split(/(\s[·/]\s)/).map(part=>/[а-яёіїєґ]/iu.test(part)?named(part):part).join(''))
  return done
}

const key='zp-lang'
/** Open the other language on the same spot. */
export function switchLanguage(next:Language,keep?:()=>void){
  if(next===language)return
  const url=new URL(location.href)
  url.searchParams.delete('lang')
  // Private mode: the address carries the choice.
  try{localStorage.setItem(key,next)}catch{url.searchParams.set('lang',next)}
  // The new page opens at once, without the starting gesture.
  try{sessionStorage.setItem('zp-retry','1')}catch{/* It asks for a gesture. */}
  keep?.()
  telemetry?.navigating()
  url.hash=''
  history.replaceState(null,'',url)
  location.reload()
}
