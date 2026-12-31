import assert from 'node:assert/strict'
import {test} from 'node:test'
import {availableParallelism,loadavg} from 'node:os'
import {Worker} from 'node:worker_threads'
import {lanesFor} from '../src/trafficLanes.ts'
import {cityJson} from './sharedPayload.ts'
import {drainWorkerUrl} from './trafficDrain.ts'
import type {City} from '../src/types.ts'

// Split from traffic.spec.ts so the 250+ view citywide drain sweep starts early
// in parallel with other specs instead of holding one pool worker for minutes.
const city:City=JSON.parse(cityJson())
const graph=lanesFor(city.roads)

test('every junction drains: no cars hold one another past the longest red',async()=>{
  // A 500 m grid of lane ends puts every junction inside some view's
  // 338 m traffic ring. Fifty seconds stopped outlasts the 35 s red, so a
  // pair still held then is a lock, not a queue. Solidarnosti at
  // Shevchenka gets five phases: an acute wedge there locked in four.
  const step=500,cells=new Map<string,[number,number,number]>()
  for(const l of graph){
    const x=Math.round(l.b[0]/step),z=Math.round(l.b[1]/step)
    cells.set(`${x},${z}`,[x*step,z*step,0])
  }
  const views=[...cells.values(),[4879,976,0],[4909,976,7],[4879,1006,19],[4849,956,33],[4899,946,51]] as [number,number,number][]
  // Each worker allocates a full World (~1.5 GB); bound concurrency under host
  // load so parallel worktrees do not thrash CPU and GC.
  const cores=availableParallelism(),busy=loadavg()[0]>=cores*0.75
  const cap=busy?2:process.env.ZP_TEST_POOL?3:4
  const threads=Math.max(1,Math.min(cap,cores-1))
  const locks=await Promise.all(Array.from({length:threads},(_,k)=>new Promise<string[]>((resolve,reject)=>{
    const worker=new Worker(drainWorkerUrl,{
      workerData:{views:views.filter((_,i)=>i%threads===k),seconds:75,limit:50}
    })
    worker.once('message',resolve)
    worker.once('error',reject)
  })))
  assert.ok(views.length>250)
  assert.deepEqual(locks.flat(),[])
})
