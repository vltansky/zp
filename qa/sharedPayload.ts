import {createHash} from 'node:crypto'
import {existsSync,globSync,mkdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {dirname,join,relative,resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {cityPayload as compute} from '../cityPayload.mjs'

// cityPayload takes about two seconds, and many specs start from its answer.
// Keep the answer under a key made of everything it is computed from: Node,
// every file it imports and all of data/. Any change there computes it anew.
const root=resolve(import.meta.dirname,'..'),folder=join(root,'node_modules/.cache/zp-city-payload')

function sources(entry:string){
  const files=new Set([entry])
  for(const file of files){
    // Types are gone when the code runs.
    const text=readFileSync(file,'utf8').replace(/\b(?:import|export) type [^'"]*from\s*['"][^'"]+['"]/g,'')
    for(const [,name] of text.matchAll(/(?:\bfrom|\bimport\(?)\s*['"](\.[^'"?]+)/g))files.add(resolve(dirname(file),name))
  }
  return [...files]
}
let key:string|undefined
function place(){
  if(key)return key
  const hash=createHash('sha256').update(process.version+process.versions.zlib)
  const inputs=[...sources(join(root,'cityPayload.mjs')),...globSync(join(root,'data/**/*.{json,bin}'))]
  for(const file of [...new Set(inputs)].sort())hash.update('\0'+relative(root,file)+'\0').update(readFileSync(file))
  return key=join(folder,hash.digest('hex').slice(0,40))
}
// The same directory name for every process of a run, worked out once.
const directory=()=>process.env.ZP_TEST_PAYLOAD??=place()

function stored(name:string,make:()=>string){
  const file=join(directory(),name)
  if(existsSync(file))return readFileSync(file,'utf8')
  const text=make()
  mkdirSync(directory(),{recursive:true})
  writeFileSync(file+'.'+process.pid+'.tmp',text)
  renameSync(file+'.'+process.pid+'.tmp',file)
  const old=globSync(join(folder,'*')).filter(f=>f!==directory()).map(f=>[f,statSync(f).mtimeMs] as const).sort((a,b)=>b[1]-a[1]).slice(2)
  for(const [f] of old)rmSync(f,{recursive:true,force:true})
  return text
}
export function cityPayload(resolveCrowns=true,includeFill=true):string{
  return stored(`${resolveCrowns}-${includeFill}.gz.txt`,()=>compute(resolveCrowns,includeFill))
}
// The same city unpacked, as text. Every caller parses a copy of its own.
export function cityJson(resolveCrowns=true,includeFill=true):string{
  return stored(`${resolveCrowns}-${includeFill}.json`,()=>gunzipSync(Buffer.from(cityPayload(resolveCrowns,includeFill),'base64')).toString())
}
