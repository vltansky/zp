import {parentPort,workerData} from 'node:worker_threads'
import './fastMath.mjs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'
import {cityJson} from './sharedPayload.ts'

export const drainWorkerUrl=new URL(import.meta.url)

// Worker for the citywide drain check in trafficDrain.spec.ts. Each view seeds
// traffic around [x, z] at signal time t and reports pairs of crossing or
// opposing cars still stopped beside each other after the longest red.
if(parentPort){
  const {views,seconds,limit}=workerData as {views:[number,number,number][];seconds:number;limit:number}
  // Pre-baked indexed payload skips rebuilding the survey index in every worker (~2x faster).
  const world=new World(JSON.parse(cityJson()) as City)
  // Keep the lane graph and start bins local to this worker. reset() reseeds
  // the fleet, clock and waves for each independent view after setting its lights.
  const t=new Traffic(world)
  const locks:string[]=[]
  for(const [x,z,time] of views){
    const p=new Player(world)
    p.x=x;p.z=z;p.belowStreet=true
    if(world.signals)world.signals.time=time
    t.reset(p)
    const stopped=new Map<number,number>()
    for(let i=0;i<seconds/.04;i++){
      t.frame(p,.04)
      for(const c of t.cars)stopped.set(c.seed,c.speed<.1?(stopped.get(c.seed)??0)+.04:0)
    }
    const held=t.cars.filter(c=>stopped.get(c.seed)!>limit)
    for(const c of held)for(const o of held){
      if(o.seed>c.seed&&Math.hypot(o.x-c.x,o.z-c.z)<8&&c.u*o.u+c.v*o.v<.72){
        locks.push(`${c.lane.road.id}/${o.lane.road.id} at ${c.x.toFixed(0)},${c.z.toFixed(0)}`)
      }
    }
  }
  parentPort.postMessage(locks)
}
