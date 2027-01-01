import assert from 'node:assert/strict'
import {isMainThread,parentPort,workerData} from 'node:worker_threads'
import {defaultWorkers,indexedCityJson,runWorkers} from './headlessDom.mjs'
import {createHeadlessWorld} from './headlessWorld.mjs'
import {cityJson} from './sharedPayload.ts'
import {distance,World,size} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import verges from '../data/vergeCrowns.json' with {type:'json'}
import avenueTrees from '../data/avenueTrees.json' with {type:'json'}

const at=([x,z])=>x.toFixed(4)+','+z.toFixed(4)

let control
function loadControl(){
  if(control)return control
  // Build the control list independently of the two in-game spatial indices.
  // The inferred plans retain reservations even where a survey wins the spot.
  const world=new World(JSON.parse(cityJson()))
  const cells=[...world.cells.values()]
  const parks=cells.flatMap(c=>parkWalks(world,c).filter(t=>t.kind==='tree').map(t=>[t.x,t.z]))
  const near=(points,source)=>points.filter(p=>source.some(q=>distance(p,q)<3.3))
  const conflicts=near(parks,verges)
  // Beside the avenue only its own survey plants trees.
  const dumka=avenueTrees.filter(([x,z])=>Math.hypot(x-268,z+342)<26)
  return control={conflicts,dumka}
}

export function checkStems(stems){
  const {conflicts,dumka}=loadControl()
  const positions=new Set(stems.map(at))
  const extra=conflicts.map(at).filter(p=>positions.has(p))
  console.log({walks:conflicts.length,duplicates:extra.length})
  assert.ok(conflicts.length&&dumka.length,'missing overlapping layer in the survey')
  for(const p of dumka)assert.ok(positions.has(at(p)),`missing surveyed stem at ${at(p)}`)
  assert.deepEqual(extra,[],'an inferred stem competes with a mapped tree')
}

if(!isMainThread){
  const {city:rawCity,owners}=workerData
  const {district}=await createHeadlessWorld(rawCity)
  const stems=[]
  for(const [i,j] of owners){
    district.update((i+.5)*size,(j+.5)*size,0,0)
    // Finish the in-flight page before forcing the exact near-detail
    // tile. Distant tiles intentionally omit stem collisions.
    if(district.pending){district.queue=[district.pending.request];district.load(Infinity)}
    district.queue=[{i,j,lod:0,architecture:0,priority:0}]
    district.load(Infinity)
    stems.push(...district.pages.get(i*65536+j).blocks)
  }
  parentPort.postMessage(stems)
}else if(import.meta.main){
  const {conflicts,dumka}=loadControl()
  const owners=new Map()
  for(const p of [...conflicts,...dumka]){
    const ij=p.slice(0,2).map(n=>Math.floor(n/size))
    owners.set(ij.join(','),ij)
  }
  const list=[...owners.values()]
  const rawCity=await indexedCityJson()
  const shards=Math.min(4,defaultWorkers(),Math.max(1,list.length))
  const parts=await runWorkers(import.meta.url,Array.from({length:shards},(_,shard)=>({
    city:rawCity,
    owners:list.filter((_,idx)=>idx%shards===shard),
  })))
  checkStems(parts.flat())
}
