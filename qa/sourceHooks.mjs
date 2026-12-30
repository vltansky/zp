// Lets Node import src/ the way the bundles do: images, sounds and models are
// empty, JSON needs no import attribute and every TypeScript feature works.
// All specs of a process then share one copy of the engine, compiled once.
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {createRequire,registerHooks,stripTypeScriptTypes} from 'node:module'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {threadId} from 'node:worker_threads'

const root=new URL('../',import.meta.url),rootPath=fileURLToPath(root)
const scheme='zp-source:',snippets=new Map()
const cache=join(rootPath,'node_modules/.cache/zp-modules')
const esbuild=createRequire(import.meta.url)('esbuild')
const version=process.version+' '+esbuild.version+' 1 '

// Keyed by the whole text, so an edited file never meets an old result.
function compile(url,text){
  const file=join(cache,createHash('sha256').update(version+url.slice(root.href.length)+'\0'+text).digest('hex'))
  try{return readFileSync(file,'utf8')}catch{}
  let code
  // Stripping keeps every line and column. Only parameter properties and
  // snippets, whose unused imports have to go, need a real transform.
  if(!url.startsWith(scheme))try{
    const warn=process.emitWarning
    process.emitWarning=()=>{}
    try{code=stripTypeScriptTypes(text,{mode:'strip'})}finally{process.emitWarning=warn}
  }catch(error){if(error.code!=='ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX')throw error}
  code??=esbuild.transformSync(text,{loader:'ts',format:'esm',target:'esnext',sourcefile:url,
    tsconfigRaw:{compilerOptions:{target:'es2022',useDefineForClassFields:true}}}).code
  mkdirSync(cache,{recursive:true})
  // Include threadId so parallel worker_threads in one process never race on the same temp file.
  const tmp=file+'.'+process.pid+'.'+threadId
  writeFileSync(tmp,code)
  renameSync(tmp,file)
  return code
}

const asset=/\.(?:png|webp|jpe?g|mp3|glb|hdr)$/
let ready=false
export function sourceHooks(){
  if(ready)return
  ready=true
  registerHooks({
    resolve(specifier,context,next){
      if(specifier.startsWith(scheme))return {url:specifier,format:'module',shortCircuit:true}
      const parentURL=context.parentURL?.startsWith(scheme)?root.href+'source.ts':context.parentURL
      // Skip the file checks and package lookups for what only the engine imports.
      if(/^\.\.?\//.test(specifier)&&parentURL?.startsWith(root.href)&&!parentURL.includes('/node_modules/')){
        if(asset.test(specifier)||specifier.endsWith('.json')&&!context.importAttributes?.type||/\?worker/.test(specifier))
          return {url:new URL(specifier,parentURL).href,format:'module',shortCircuit:true}
      }
      return next(specifier,{...context,parentURL})
    },
    load(url,context,next){
      const done=source=>({format:'module',source,shortCircuit:true})
      if(url.startsWith(scheme))return done(compile(url,snippets.get(url)))
      if(!url.startsWith(root.href)||url.includes('/node_modules/'))return next(url,context)
      if(asset.test(url))return done('export default {}')
      if(url.includes('?worker'))return done(`export default function InlineWorker(){throw Error('Bundle the game to start a worker')}`)
      if(url.endsWith('.json')&&!context.importAttributes?.type)return done('export default '+readFileSync(fileURLToPath(url),'utf8'))
      if(url.endsWith('.ts'))return done(compile(url,readFileSync(fileURLToPath(url),'utf8')))
      return next(url,context)
    }
  })
}

// Runs a TypeScript snippet whose imports start at the repo root.
export function importSnippet(source,name){
  sourceHooks()
  const url=scheme+name+'-'+createHash('sha256').update(source).digest('hex').slice(0,12)
  snippets.set(url,source)
  return import(url)
}
