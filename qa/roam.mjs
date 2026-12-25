// Sends a robot along every mapped street and path with the game's own
// controls and collision, and lists where a player would get stuck, sink or
// fall. Nothing is drawn.
// The run fails when a player ends up somewhere only the map gets them out of:
// a car the road button cannot free, a pocket with no exit, a deck that lifts
// or fences whoever passes under it. The rest of the list is for reading:
// a gate, a doorway or a cliff on a mapped line can be right.
//   node qa/roam.mjs [out.json] [--parts drive,walk,wild,land,under] [--shares 4]
import {writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

const args=process.argv.slice(2)
const option=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1]}
const out=args[0]?.startsWith('--')?undefined:args[0]
const parts=(option('parts')??'drive,walk,wild,land,under').split(','),shares=Number(option('shares')??4)
const city=gunzipSync(Buffer.from(cityPayload(),'base64')).toString()
const source=`
  import {roam} from './qa/roamPilot.ts'
  window.roam=async(share,shares,parts)=>roam(await (await fetch('/zp/city.json')).json(),share,shares,parts)`
const route=r=>r.url().endsWith('city.json')?{contentType:'application/json',body:city}:undefined
const started=performance.now()
// Pages of one browser can share a process, so every share gets its own.
const results=await Promise.all(Array.from({length:shares},(_,share)=>withBrowser(async browser=>{
  const {page,errors}=await mount(browser,source,{route})
  const result=await page.evaluate(([share,shares,parts])=>roam(share,shares,parts),[share,shares,parts])
  return {...result,errors}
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
