import {activeStudy as facadeStudy} from './places/scenery/facadeVersion.ts'
import type {DistrictRows} from './districtPacks.ts'
import {device} from './deviceProfile.ts'
import GroundWorker from './groundWorker.ts?worker'
import type {GroundData,GroundJob} from './groundWorker.ts'
import type {BounceData,BounceJob} from './bounceField.ts'
import type {MapBlockData,MapBlockJob} from './mapBlockBuild.ts'
import type {City} from './types.ts'

type Tile=Omit<GroundJob,'id'> & {priority:number}
type Job={id:number;tile:Tile;result?:GroundData;start?:number;expired?:boolean}
const address=({i,j,lod,architecture=lod}:Omit<Tile,'priority'>)=>i+','+j+','+lod+','+architecture
// Like Godot's WorkerThreadPool low-priority queue, admit only a few jobs at
// once. A reordered plan then reaches the worker within one job instead of
// waiting behind a dozen stale tiles, and the main thread can build any tile
// that has not been posted yet without duplicating work.
const depth=2
// Release the bitmaps of a result that will never be assembled.
export function discard(result:GroundData){
  result.mask.close()
  result.wear?.close()
}

export class GroundQueue{
  private worker?:Worker
  private deferred=false
  private pendingBytes?:Uint8Array<ArrayBuffer>
  private started=0
  private ready=false
  private districts:DistrictRows[]=[]
  districtsSeen=0
  district(rows:DistrictRows){
    this.districtsSeen++
    if(!this.worker&&!this.deferred)return
    if(!this.ready)this.districts.push(rows)
    else this.worker!.postMessage({district:rows})
  }
  private serial=0
  private wanted:Tile[]=[]
  private flight=new Set<number>()
  private jobs=new Map<string,Job>()
  private wake?:()=>void
  // One overhead block at a time. It waits behind every wanted street tile,
  // unless the visitor flies: the blocks are then what they look at.
  private block?:{job:MapBlockJob;posted:boolean;urgent:boolean;done:(data:MapBlockData|null)=>void}
  // Reflected sunlight, traced once no visible tile waits.
  private glow?:{job:BounceJob;posted:boolean;done:(data:BounceData|null)=>void}
  stats={used:0,cached:0,wallHits:0,failed:false}
  constructor(mode:'worker'|'local'|'deferred'='worker'){
    if(mode==='local')return
    // The worker unpacks the map with the browser's own stream (gunzip.ts has the
    // fallback, for the page only). Without it pages are built on the main thread.
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof DecompressionStream==='undefined')return
    if(mode==='deferred'){this.deferred=true;return}
    this.spawn()
  }
  private spawn(){
    try{
      const worker=this.worker=new GroundWorker()
      worker.onerror=event=>{event.preventDefault();this.stop(event.message)}
      worker.onmessageerror=()=>this.stop('Invalid terrain response')
      worker.onmessage=({data})=>{
        this.wake?.()
        if(data==='ready'){
          this.ready=true
          for(const rows of this.districts)this.district(rows)
          this.districts=[]
          this.pump()
          return
        }
        if(data.error){this.stop(data.error);return}
        if(data.cached)this.stats.cached++
        if(data.wallHit)this.stats.wallHits++
        this.flight.delete(data.id)
        // Two jobs can be in flight, but expensive terrain work is serial.
        // Give the second job its own deadline once the first replies.
        // Later replies must never extend an older, genuinely stalled job.
        for(const next of this.jobs.values()){
          if(next.id>data.id&&this.flight.has(next.id)){
            next.start=performance.now()
            next.expired=undefined
          }
        }
        if('light' in data){
          const done=this.glow?.done
          this.glow=undefined
          done?.(data.light)
          this.pump()
          return
        }
        if('block' in data){
          const done=this.block?.done
          this.block=undefined
          done?.(data.block)
          this.pump()
          return
        }
        // A teleport or promotion can retire a job while its bitmap is in flight.
        let job:Job|undefined
        for(const j of this.jobs.values())if(j.id===data.id)job=j
        if(job)job.result=data.result
        else discard(data.result)
        this.pump()
      }
    }catch(error){this.stop(error)}
  }
  // Download the script alongside the map. Only count time spent waiting
  // for the worker once the main thread has handed over its copy of the map.
  // In deferred mode, hold the compressed bytes until activate() after boot
  // reveal so mobile avoids duplicate city.bin parsing and peak worker RAM.
  start(bytes:Uint8Array<ArrayBuffer>){
    if(this.deferred){
      this.pendingBytes=bytes
      return
    }
    this.started=performance.now()
    try{
      if(facadeStudy)this.worker?.postMessage({facadeStudy})
      this.worker?.postMessage(bytes,[bytes.buffer])
    }catch(error){this.stop(error)}
  }
  /** Estimated trees of a town. The worker waits for them: pits, walks and
   * street furniture must be laid out around the stems the page draws. */
  plant(trees:City['trees']){
    this.trees=trees
    if(!this.deferred)this.worker?.postMessage({trees})
  }
  private trees?:City['trees']
  activate(){
    if(!this.deferred)return
    this.deferred=false
    this.spawn()
    const bytes=this.pendingBytes
    this.pendingBytes=undefined
    if(bytes&&this.worker)this.start(bytes)
    if(this.trees)this.plant(this.trees)
  }
  private stop(error:unknown){
    this.stats.failed=true
    console.warn('Using synchronous terrain',error)
    this.dispose()
  }
  dispose(){
    this.deferred=false
    this.pendingBytes=undefined
    this.worker?.terminate()
    this.worker=undefined
    for(const job of this.jobs.values())if(job.result)discard(job.result)
    this.jobs.clear()
    this.flight.clear()
    this.glow?.done(null)
    this.glow=undefined
    this.block?.done(null)
    this.block=undefined
    this.wake?.()
  }
  // Post the most urgent planned tiles while fewer than depth are in flight.
  private pump(){
    if(!this.worker||!this.ready)return
    if(this.block?.urgent)this.postBlock()
    for(const tile of this.wanted){
      if(this.flight.size>=depth)break
      const job=this.jobs.get(address(tile))
      if(!job||job.start!==undefined)continue
      job.start=performance.now()
      this.flight.add(job.id)
      this.worker.postMessage({i:tile.i,j:tile.j,lod:tile.lod,architecture:tile.architecture,id:job.id,textureSize:device.textureSize})
    }
    const glow=this.glow
    if(glow&&!glow.posted&&this.flight.size<depth){
      glow.posted=true
      this.flight.add(glow.job.id)
      this.worker.postMessage(glow.job)
    }
    this.postBlock()
  }
  private postBlock(){
    const block=this.block
    if(!block||block.posted||this.flight.size>=depth)return
    block.posted=true
    this.flight.add(block.job.id)
    this.worker!.postMessage(block.job)
  }
  get lightReady(){return !!this.worker&&this.ready&&!this.glow}
  light(job:Omit<BounceJob,'id'|'light'>,done:(data:BounceData|null)=>void){
    this.glow={job:{...job,light:true,id:++this.serial},posted:false,done}
    this.pump()
  }
  get mapWorker(){return !!this.worker||this.deferred}
  get mapIdle(){return !!this.worker&&this.ready&&!this.block}
  // The caller owns the bitmap of the reply. Null means the block failed or
  // the worker stopped.
  mapBlock(job:Omit<MapBlockJob,'id'>,done:(data:MapBlockData|null)=>void,urgent=false){
    if(this.deferred)this.activate()
    this.block={job:{...job,id:++this.serial},posted:false,urgent,done}
    this.pump()
  }
  plan(queue:Tile[]){
    if(!this.worker&&!this.deferred)return
    // Bound outstanding masks and retain useful results across small yaw changes.
    // Small far masks can cover a full frame of uploads. Cap the larger
    // 1040px foreground masks separately to bound transient bitmap memory.
    // Before the worker is ready the plan is only recorded, so a boot
    // request can start as soon as the city has been parsed.
    const next:Tile[]=[]
    let large=0
    for(const tile of queue){
      if(tile.lod===0&&++large>3)break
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
  // Whether the worker owns the tile, so the main thread should wait for it.
  posted(tile:Omit<Tile,'priority'>){
    return !!this.worker&&this.jobs.get(address(tile))?.start!==undefined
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
  take(tile:Tile,starting=false){
    if(!this.worker)return
    if(!this.ready){
      if(performance.now()-this.started<(starting?30000:10000))return null
      this.stop('Worker startup timeout')
      return
    }
    const key=address(tile),job=this.jobs.get(key)
    if(!job)return null
    if(!job.result){
      // A stalled worker must never leave the district permanently unsettled.
      // The first page also builds city-wide footpaths. On slower phones
      // allow that cold job to finish instead of repeating it on the UI thread.
      const limit=starting?20000:device.mobile?12000:4000
      if(job.start===undefined||performance.now()-job.start<limit)return null
      // A long first WebGL draw can exceed this deadline while the
      // worker's reply is already queued. Give the event loop a turn
      // before abandoning that reply and rebuilding on the main thread.
      if(job.expired===undefined){
        job.expired=false
        const start=job.start
        setTimeout(()=>{if(job.start===start)job.expired=true},100)
      }
      if(!job.expired)return null
      this.stop('Terrain worker timeout')
      return
    }
    this.jobs.delete(key)
    this.stats.used++
    return job.result
  }
}
