import GroundWorker from './groundWorker.ts?worker&inline'
import type {GroundData,GroundJob} from './groundWorker.ts'

type Tile=Omit<GroundJob,'id'> & {priority:number}
const address=({i,j,lod,architecture=lod}:Tile)=>i+','+j+','+lod+','+architecture
export const urgent=147

export class GroundQueue{
  private worker?:Worker
  private started=performance.now()
  private ready=false
  private serial=0
  private jobs=new Map<string,{id:number;result?:GroundData;start:number}>()
  stats={used:0,failed:false}
  constructor(bytes:Uint8Array){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return
    try{
      const worker=this.worker=new GroundWorker()
      worker.onerror=event=>{event.preventDefault();this.stop(event.message)}
      worker.onmessageerror=()=>this.stop('Invalid terrain response')
      worker.onmessage=({data})=>{
        if(data==='ready'){this.ready=true;return}
        if(data.error){this.stop(data.error);return}
        // A teleport or promotion can retire a job while its bitmap is in flight.
        for(const job of this.jobs.values())if(job.id===data.id){job.result=data.result;return}
        data.result.mask.close()
      }
      worker.postMessage(bytes,[bytes.buffer])
    }catch(error){this.stop(error)}
  }
  private stop(error:unknown){
    this.worker?.terminate()
    this.worker=undefined
    this.stats.failed=true
    console.warn('Using synchronous terrain',error)
    for(const job of this.jobs.values())job.result?.mask.close()
    this.jobs.clear()
  }
  plan(queue:Tile[]){
    if(!this.worker||!this.ready)return
    // Bound outstanding masks and retain useful results across small yaw changes.
    // Small far masks can cover a full frame of uploads. Cap the larger
    // 1040px foreground masks separately to bound transient bitmap memory.
    const next:Tile[]=[]
    let large=0
    for(const tile of queue){
      if(tile.lod===0&&++large>3)break
      next.push(tile)
      if(next.length===12)break
    }
    const keep=new Set(next.map(address))
    for(const [key,job] of this.jobs)if(!keep.has(key)){
      job.result?.mask.close()
      this.jobs.delete(key)
    }
    for(const tile of next){
      const key=address(tile)
      if(this.jobs.has(key))continue
      const id=++this.serial
      this.jobs.set(key,{id,start:performance.now()})
      this.worker.postMessage({i:tile.i,j:tile.j,lod:tile.lod,architecture:tile.architecture,id})
    }
  }
  take(tile:Tile){
    if(!this.worker)return
    if(!this.ready){
      if(performance.now()-this.started<10000)return null
      this.stop('Worker startup timeout')
      return
    }
    const key=address(tile),job=this.jobs.get(key)
    if(!job)return null
    if(!job.result){
      // A stalled worker must never leave the district permanently unsettled.
      if(performance.now()-job.start<4000)return null
      this.stop('Terrain worker timeout')
      return
    }
    this.jobs.delete(key)
    this.stats.used++
    return job.result
  }
}
