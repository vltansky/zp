import GroundWorker from './groundWorker.ts?worker&inline'
import type {GroundData,GroundJob} from './groundWorker.ts'
import {device} from './deviceProfile.ts'

type Tile=Omit<GroundJob,'id'> & {priority:number}
type Job={id:number;tile:Tile;result?:GroundData;start?:number}
type Slot={worker:Worker;ready:boolean;flight:number}
const address=({i,j,lod,architecture=lod}:Omit<Tile,'priority'>)=>i+','+j+','+lod+','+architecture
// Release the bitmaps of a result that will never be assembled.
export function discard(result:GroundData){
  result.mask.close()
  result.wear?.close()
}

export class GroundQueue{
  private slots:Slot[]=[]
  private started=performance.now()
  private serial=0
  private wanted:Tile[]=[]
  private jobs=new Map<string,Job>()
  private wake?:()=>void
  // Keep at most 1 job in flight per worker when pooled (2 on single worker),
  // so reordered plans reach a free worker immediately without stale backlog.
  private depth=2
  stats={used:0,failed:false}
  constructor(bytes:Uint8Array){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return
    const cores=typeof navigator!=='undefined'?navigator.hardwareConcurrency??2:2
    const count=!device.mobile&&cores>=4?2:1
    this.depth=count>1?1:2
    try{
      for(let i=0;i<count;i++){
        const worker=new GroundWorker()
        const slot:Slot={worker,ready:false,flight:0}
        worker.onerror=event=>{event.preventDefault();this.stop(event.message)}
        worker.onmessageerror=()=>this.stop('Invalid terrain response')
        worker.onmessage=({data})=>{
          this.wake?.()
          if(data==='ready'){slot.ready=true;this.pump();return}
          if(data.error){this.stop(data.error);return}
          slot.flight=Math.max(0,slot.flight-1)
          // A teleport or promotion can retire a job while its bitmap is in flight.
          let job:Job|undefined
          for(const j of this.jobs.values())if(j.id===data.id)job=j
          if(job)job.result=data.result
          else discard(data.result)
          this.pump()
        }
        const payload=i===count-1?bytes:bytes.slice()
        worker.postMessage(payload,[payload.buffer])
        this.slots.push(slot)
      }
    }catch(error){this.stop(error)}
  }
  private stop(error:unknown){
    for(const {worker} of this.slots)worker.terminate()
    this.slots.length=0
    this.stats.failed=true
    console.warn('Using synchronous terrain',error)
    for(const job of this.jobs.values())if(job.result)discard(job.result)
    this.jobs.clear()
    this.wake?.()
  }
  // Post the most urgent planned tiles to ready workers with spare capacity.
  private pump(){
    if(!this.slots.length)return
    for(const tile of this.wanted){
      let target:Slot|undefined
      for(const s of this.slots){
        if(!s.ready||s.flight>=this.depth)continue
        if(!target||s.flight<target.flight)target=s
      }
      if(!target)break
      const job=this.jobs.get(address(tile))
      if(!job||job.start!==undefined)continue
      job.start=performance.now()
      target.flight++
      target.worker.postMessage({i:tile.i,j:tile.j,lod:tile.lod,architecture:tile.architecture,id:job.id})
    }
  }
  plan(queue:Tile[]){
    if(!this.slots.length)return
    // Bound outstanding masks and retain useful results across small yaw changes.
    // Small far masks can cover a full frame of uploads. Cap the larger
    // 1040px foreground masks separately without starving lower-LOD tiles behind them.
    // Before a worker is ready the plan is only recorded, so a boot
    // request can start as soon as the city has been parsed.
    const next:Tile[]=[]
    let large=0
    for(const tile of queue){
      if(tile.lod===0&&large>=3)continue
      if(tile.lod===0)large++
      next.push(tile)
      if(next.length===12)break
    }
    const keep=new Set(next.map(address))
    for(const [key,job] of this.jobs)if(!keep.has(key)){
      if(job.result)discard(job.result)
      this.jobs.delete(key)
    }
    for(const tile of next){
      const key=address(tile)
      if(!this.jobs.has(key))this.jobs.set(key,{id:++this.serial,tile})
    }
    this.wanted=next
    this.pump()
  }
  // A finished result, without the timeouts of take. Used while the main
  // thread builds the arrival in parallel with the worker.
  claim(tile:Omit<Tile,'priority'>){
    const key=address(tile),job=this.jobs.get(key)
    if(!job?.result)return
    this.jobs.delete(key)
    this.stats.used++
    return job.result
  }
  // Whether a worker owns the tile, so the main thread should wait for it.
  posted(tile:Omit<Tile,'priority'>){
    return this.slots.length>0&&this.jobs.get(address(tile))?.start!==undefined
  }
  // Resolve on the next worker message, or after the given delay. A zero
  // delay yields to the event loop so finished results can arrive.
  settle(ms:number){
    return new Promise<void>(resolve=>{
      const timer=setTimeout(done,ms)
      function done(){clearTimeout(timer);resolve()}
      this.wake=done
    })
  }
  take(tile:Tile){
    if(!this.slots.length)return
    if(!this.slots.some(s=>s.ready)){
      if(performance.now()-this.started<10000)return null
      this.stop('Worker startup timeout')
      return
    }
    const key=address(tile),job=this.jobs.get(key)
    if(!job)return null
    if(!job.result){
      // A stalled worker must never leave the district permanently unsettled.
      if(job.start===undefined||performance.now()-job.start<4000)return null
      this.stop('Terrain worker timeout')
      return
    }
    this.jobs.delete(key)
    this.stats.used++
    return job.result
  }
}
