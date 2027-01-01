// Runs many specs one after another in this process, so the engine, its
// compiled code and the read-only worlds are prepared once and not per file.
// Several copies run at a time and claim files from one shared list.
import {closeSync,openSync,readFileSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {test} from 'node:test'
import {pathToFileURL} from 'node:url'
import './fastMath.mjs'
import {sourceHooks} from './sourceHooks.mjs'
import {changedInputs,selectWorld} from './prepared.ts'
import {done,fixture} from './specGroups.mjs'

const {dir,queues}=JSON.parse(readFileSync(process.env.ZP_TEST_POOL,'utf8'))
const files=queues.flatMap(q=>q.files),id=new Map(files.map((f,i)=>[f,'file-'+i]))
const claim=name=>{
  try{closeSync(openSync(join(dir,name),'wx'));return true}
  catch(error){if(error.code==='EEXIST')return false;throw error}
}
// Files that share a world stay together. A free process opens the next
// untouched queue, or helps with the longest one left.
let queue
function next(){
  for(;;){
    const taken=new Set(readdirSync(dir)),left=queues.map(q=>q.files.filter(f=>!taken.has(id.get(f))))
    if(!left.some(q=>q.length))return
    if(queue===undefined||!left[queue].length){
      const fresh=left.findIndex((q,k)=>q.length&&!taken.has('queue-'+k))
      if(fresh>=0){if(!claim('queue-'+fresh))continue;queue=fresh}
      else queue=left.reduce((best,q,k)=>q.length>left[best].length?k:best,0)
    }
    if(claim(id.get(left[queue][0])))return left[queue][0]
  }
}

// A spec may install browser globals or variables. Its own process used to
// end with them, here they are put back before the next file loads.
function snapshot(object){return new Map(Reflect.ownKeys(object).map(k=>[k,Object.getOwnPropertyDescriptor(object,k)]))}
const same=(a,b)=>a&&b&&a.value===b.value&&a.get===b.get&&a.set===b.set&&a.writable===b.writable&&a.enumerable===b.enumerable&&a.configurable===b.configurable
function restore(object,before){
  for(const key of Reflect.ownKeys(object))if(!before.has(key))Reflect.deleteProperty(object,key)
  for(const [key,was] of before)if(!same(was,Object.getOwnPropertyDescriptor(object,key)))Object.defineProperty(object,key,was)
}
const env={...process.env},cwd=process.cwd()

sourceHooks()
// Evaluate src/season.ts once before any spec stubs globalThis.document so
// pooled workers stay on the measured summer baseline (src/season.ts).
await import('../src/season.ts')
const scope=snapshot(globalThis)
for(let file;file=next();){
  selectWorld(fixture(readFileSync(file,'utf8')))
  // The runner would start a test the moment it is declared, before the rest
  // of the module has run. In a process of its own a spec loads first.
  let broken,loaded
  void test(done,()=>new Promise(resolve=>{loaded=resolve}))
  try{await import(pathToFileURL(resolve(file)))}catch(error){broken=error}
  loaded()
  // Tests run in order, so this one ends after all of the file's own.
  await test(done+file,()=>{
    if(broken)throw broken
    const changed=changedInputs()
    if(changed.length)throw Error('changed what other specs share: '+changed.join(', '))
  })
  restore(globalThis,scope)
  for(const key of Object.keys(process.env))if(!(key in env))delete process.env[key]
  for(const key of Object.keys(env))if(process.env[key]!==env[key])process.env[key]=env[key]
  if(process.cwd()!==cwd)process.chdir(cwd)
}
