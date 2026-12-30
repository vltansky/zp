// Sends a robot along every mapped street and path with the game's own
// controls and collision, and lists where a player would get stuck, sink or
// fall. Nothing is drawn — runs directly in parallel Node worker_threads.
// The run fails when a player ends up somewhere only the map gets them out of:
// a car the road button cannot free, a pocket with no exit, a deck that lifts
// or fences whoever passes under it. The rest of the list is for reading:
// a gate, a doorway or a cliff on a mapped line can be right.
//   node qa/roam.mjs [out.json] [--parts drive,walk,wild,land,under] [--shares N]
import {writeFile} from 'node:fs/promises'
import {availableParallelism} from 'node:os'
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'

if(!isMainThread){
  await import('./fastMath.mjs')
  const {sourceHooks}=await import('./sourceHooks.mjs')
  // Street/foliage modules create dummy procedural textures at import time.
  // Nothing is rendered during roam, so a minimal headless DOM/canvas stub suffices.
  const noop=()=>{}
  const ctx=new Proxy({
    measureText:t=>({width:String(t).length*8}),
    getImageData:(_,__,w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)}),
    createLinearGradient:()=>({addColorStop:noop}),
    createRadialGradient:()=>({addColorStop:noop}),
    createPattern:()=>({}),
  },{get:(t,k)=>k in t?t[k]:noop})
  const el=()=>({width:1,height:1,style:{},getContext:()=>ctx,toDataURL:()=>'',addEventListener:noop,removeEventListener:noop,setAttribute:noop})
  globalThis.document={createElement:el,createElementNS:el}
  globalThis.Image=class{width=1;height=1;naturalWidth=1;naturalHeight=1;complete=true;addEventListener=noop;removeEventListener=noop;decode(){return Promise.resolve()}set src(_){}}
  globalThis.window=globalThis
  sourceHooks()
  const warn=console.warn
  console.warn=(...a)=>{if(String(a[0]).startsWith('Decoding scans on the main thread'))return;warn(...a)}
  const {roam}=await import('./roamPilot.ts')
  console.warn=warn
  const {share,shares,parts,city}=workerData
  const result=await roam(JSON.parse(city),share,shares,parts)
  parentPort.postMessage({...result,errors:[]})
}else{
  const {cityJson}=await import('./sharedPayload.ts')
  const args=process.argv.slice(2)
  const option=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1]}
  const out=args[0]?.startsWith('--')?undefined:args[0]
  const parts=(option('parts')??'drive,walk,wild,land,under').split(',')
  const shares=Number(option('shares')??Math.min(8,Math.max(4,availableParallelism()-2)))
  const city=cityJson()
  const started=performance.now()
  const self=fileURLToPath(import.meta.url)
  const results=await Promise.all(Array.from({length:shares},(_,share)=>new Promise((resolve,reject)=>{
    const w=new Worker(self,{workerData:{share,shares,parts,city}})
    let done=false
    w.once('message',msg=>{done=true;w.terminate();resolve(msg)})
    w.once('error',reject)
    w.once('exit',code=>{if(!done)reject(Error(`roam worker ${share} exited with code ${code}`))})
  })))
  const faults=results.flatMap(r=>r.faults),errors=results.flatMap(r=>r.errors)
  const metres=results.reduce((m,r)=>({drive:m.drive+r.metres.drive,walk:m.walk+r.metres.walk}),{drive:0,walk:0})
  const tally={}
  for(const f of faults)(tally[f.mode+' '+f.kind]??=[]).push(f)
  console.log(`${results.reduce((n,r)=>n+r.ways,0)} ways, ${(metres.drive/1000).toFixed(0)} km driven, ${(metres.walk/1000).toFixed(0)} km walked, ${((performance.now()-started)/1000).toFixed(0)} s`)
  for(const [name,list] of Object.entries(tally).sort((a,b)=>b[1].length-a[1].length)){
    const causes={}
    for(const f of list){const c=f.why.replace(/ [-\w/.]*\d.*/,'');causes[c]=(causes[c]??0)+1}
    console.log(name.padEnd(20),String(list.length).padStart(5),' ',Object.entries(causes).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([c,n])=>c+' '+n).join(', '))
  }
  if(errors.length)console.log(errors.slice(0,5))
  if(out)await writeFile(out,JSON.stringify({parts,metres,faults,errors},null,1))
  // A larger closed yard is what the map data shows there.
  const tight=30,dead=faults.filter(f=>/^(trapped|lifted|fenced)$/.test(f.kind)||f.kind==='pocket'&&f.area<tight)
  for(const f of dead)console.log(`  ${f.mode} ${f.kind} at ${f.at.join(', ')}: ${f.why}`)
  process.exitCode=errors.length||dead.length?1:0
}
