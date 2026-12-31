// Own process: the page language is read once, when i18n.ts loads.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {previewScript} from '../aerialPreview.mjs'
import {gameClubs} from '../src/gameClubs.ts'
import start from '../src/enStart.ts'
import rest from '../src/en.ts'
import * as sections from '../src/en/index.ts'

Object.assign(globalThis,{document:{documentElement:{lang:'en'}}})
const {addWords,decimal,english,placeName,tr}=await import('../src/i18n.ts')
addWords(rest)

const cyrillic=/[а-яёіїєґ]/iu
const sources=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.ts')).map(f=>'src/'+f.replaceAll('\\','/'))
const readCache=new Map<string,string>()
const read=(file:string)=>{
  let text=readCache.get(file)
  if(text===undefined){text=readFileSync(file,'utf8');readCache.set(file,text)}
  return text
}
const literal=/\btr\('((?:[^'\\]|\\.)*)'\)/g
const plain=(text:string)=>text.replace(/\\(.)/g,'$1')
const said=new Map(sources.map(f=>[f,[...read(f).matchAll(literal)].map(m=>plain(m[1])).filter(t=>cyrillic.test(t))] as const).filter(([,texts])=>texts.length))

test('every text of the interface has an English line',()=>{
  assert.ok(english&&said.size>60)
  const missing=[...said].flatMap(([f,texts])=>texts.filter(t=>cyrillic.test(tr(t))).map(t=>f+': '+t))
  assert.deepEqual([...new Set(missing)],[],'Add these texts to src/en/<topic>.ts')
})

test('files that speak to the player leave no text outside tr()',()=>{
  // Chat pins and signs drawn in the scene are the same for everyone.
  const same=new Set(['📍 Маршрут ','ВАЗ-','КВАС','хлібний, холодний','Здача з 500','— тільки','після обіду!'])
  const loose:string[]=[]
  for(const [file] of said){
    const code=read(file).replace(/^\s*\/\/.*$/gm,'').replace(literal,'')
    for(const m of code.matchAll(/(['"])((?:(?!\1)[^\\\n]|\\.)*)\1/g)){
      const text=plain(m[2])
      if(cyrillic.test(text)&&!same.has(text)&&cyrillic.test(tr(text))&&text.length<200&&file!=='src/addressSearch.ts')loose.push(file+': '+text)
    }
  }
  assert.deepEqual(loose,[],'Wrap these texts in tr()')
})

test('texts used before the city loads are in the small dictionary',()=>{
  const seen=new Set<string>(),queue=['src/launch.ts']
  while(queue.length){
    const file=queue.pop()!
    if(seen.has(file)||!file.endsWith('.ts'))continue
    seen.add(file)
    for(const m of read(file).matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?from\s*)?'(\.[^']+)'/gm))queue.push(join(dirname(file),m[1]))
  }
  assert.ok(seen.has('src/startup.ts')&&!seen.has('src/en.ts')&&!seen.has('src/control.ts'))
  const small=start as Record<string,string>
  const core=(t:string)=>t.replace(/^[\s·,.:→]+|[\s·,:→]+$/g,'')
  assert.deepEqual([...seen].flatMap(f=>(said.get(f)??[]).filter(t=>!(t in small)&&!(core(t) in small)).map(t=>f+': '+t)),[],'Move these lines to src/enStart.ts')
})

test('the dictionaries hold no leftovers and no Cyrillic answers',()=>{
  const srcText=[...sources.filter(f=>!/\/en(?:Start)?\.ts$|\/en\//.test(f)),'relay/requests.js','src/previewClient.js'].map(read).concat(gameClubs.map(c=>'Ігротека «'+c.name+'»')).join('\n')
  const dataFiles=['data/atlasPois.json','data/city.json','data/addresses.json','data/outsideStreets.json','data/outside_streets.py']
  // Extract quoted literals in one pass so ~99% of dictionary keys resolve in O(1)
  // instead of scanning 35 MB of JSON per key. Substring fallback preserves exact semantics.
  const literals=new Set<string>()
  const indexLiterals=(text:string)=>{
    for(const m of text.matchAll(/(['"])((?:(?!\1)[^\\\n]|\\.)*)\1/g)){
      if(cyrillic.test(m[2]))literals.add(plain(m[2]))
    }
  }
  indexLiterals(srcText)
  let dataText:string|undefined
  const data=()=>{
    if(dataText===undefined){
      dataText=dataFiles.map(read).join('\n')
      indexLiterals(dataText)
    }
    return dataText
  }
  const has=(haystack:string,key:string)=>haystack.includes(key)||haystack.includes(key.replaceAll('"','\\"'))||haystack.includes(key.replaceAll("'","\\'"))
  for(const [key,value] of Object.entries({...start,...rest})){
    const found=literals.has(key)||has(srcText,key)||(data(),literals.has(key))||has(data(),key)
    assert.ok(found,'Nothing says «'+key+'» any more')
    assert.doesNotMatch(value,cyrillic,key)
    assert.ok(value.trim(),key)
  }
  assert.deepEqual(Object.keys(start).filter(k=>k in rest),[],'one line per text')
})

test('every src/en module is indexed in order with no duplicate keys',()=>{
  const files=readdirSync('src/en').filter(f=>f.endsWith('.ts')&&f!=='index.ts').map(f=>f.slice(0,-3)).sort()
  const exported=Object.keys(sections)
  assert.deepEqual([...exported].sort(),files,'export every src/en/*.ts module from src/en/index.ts')
  assert.deepEqual(exported,[...exported].sort(),'keep src/en/index.ts sorted by file name')
  const seen=new Map<string,string>(),dupes:string[]=[]
  for(const [name,dict] of Object.entries(sections)){
    for(const key of Object.keys(dict)){
      const prev=seen.get(key)
      if(prev)dupes.push(`${key} (${prev} & ${name})`)
      else seen.set(key,name)
    }
  }
  assert.deepEqual(dupes,[],'duplicate key across src/en/*.ts modules')
})

test('separators and unknown texts survive',()=>{
  assert.equal(tr(' · рекорд '),' · best ')
  assert.equal(tr('Щось нове'),'Щось нове')
  assert.equal(decimal('1.5'),'1.5')
})

test('streets and places read in Latin letters',()=>{
  for(const [from,to] of [['вулиця Перемоги','Peremohy Street'],['Соборний проспект, 152-А','152-A Sobornyi Avenue'],
    ['Набережна вулиця','Naberezhna Street'],['Згурівська вулиця','Zghurivska Street'],['Нова Пошта №5','Nova Poshta No. 5'],
    ['Вулиця · вулиця Правди','Street · Pravdy Street'],['Хортиця','Khortytsia'],['Кафе «Їжачок»','Kafe “Yizhachok”'],['City Mall','City Mall']])
    assert.equal(placeName(from),to)
  const city=JSON.parse(read('data/city.json'))
  for(const p of city.places)for(const text of [p.name,p.current,p.note])assert.doesNotMatch(placeName(text),cyrillic)
  for(const p of city.places)assert.ok(tr(p.note)!==p.note,'No English note for '+p.name)
  for(const [name] of JSON.parse(read('data/addresses.json')).streets)assert.doesNotMatch(placeName(name),/[а-яёіїєґ]|undefined/iu)
})

test('an English player finds a place by its English or Ukrainian name',async()=>{
  const {AddressIndex}=await import('../src/addressSearch.ts')
  const index=new AddressIndex(JSON.parse(read('data/addresses.json')),JSON.parse(read('data/city.json')).places)
  for(const query of ['Zaporizhzhia Circus','Запорізький цирк'])assert.equal(index.search(query)[0].label,'Zaporizhzhia Circus',query)
  assert.equal(index.search('Sobornyi Avenue 152')[0].label,'152 Sobornyi Avenue')
})

type Visit={search?:string;languages?:string[];zone?:string;saved?:Record<string,string>;webdriver?:boolean;agent?:string}
function visit({search='',languages=['en-US'],zone='Europe/London',saved={},webdriver=false,agent='Chrome'}:Visit){
  const store=new Map(Object.entries(saved)),strong={textContent:''},small={textContent:''}
  const documentElement={lang:'uk',classList:{toggle(){}}}
  runInNewContext(previewScript(),{window:{},location:{hash:'#home',search},URLSearchParams,matchMedia:()=>({matches:false}),
    navigator:{languages,language:languages[0],webdriver,userAgent:agent},
    Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:zone})})},
    localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)}},
    document:{documentElement,title:'',getElementById:()=>null,querySelector:()=>({querySelector:(s:string)=>s==='strong'?strong:small})}})
  return {language:documentElement.lang,kept:store.get('zp-lang'),loading:strong.textContent}
}
test('the first visit picks the language from the browser and keeps it',()=>{
  assert.deepEqual(visit({}),{language:'en',kept:'en',loading:'Loading…'})
  assert.deepEqual(visit({languages:['de-DE','fr']}),{language:'en',kept:'en',loading:'Loading…'})
  for(const v of [{languages:['uk-UA','en']},{languages:['en-US','uk']},{languages:['ru-RU']},{zone:'Europe/Kiev'},{zone:'Europe/Kyiv'}])
    assert.deepEqual(visit(v),{language:'uk',kept:'uk',loading:''},JSON.stringify(v))
})
test('a choice wins, earlier players keep Ukrainian, checks and robots see the original',()=>{
  assert.equal(visit({languages:['uk'],saved:{'zp-lang':'en'}}).language,'en')
  assert.equal(visit({saved:{'zp-lang':'uk'}}).language,'uk')
  assert.equal(visit({saved:{'zp-played':'1'}}).language,'uk')
  assert.equal(visit({search:'?lang=en',languages:['uk']}).language,'en')
  assert.equal(visit({search:'?lang=uk'}).language,'uk')
  for(const v of [{search:'?qa'},{webdriver:true},{agent:'Googlebot/2.1'}])assert.deepEqual(visit(v),{language:'uk',kept:undefined,loading:''})
  assert.equal(visit({search:'?qa&lang=en'}).language,'en')
})

test('names the game looks up in the map stay as the map writes them',()=>{
  for(const file of said.keys())assert.doesNotMatch(read(file),/\bstreets:\[tr\(/,file)
})
