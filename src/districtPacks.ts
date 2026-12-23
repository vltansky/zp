import type {World} from './geography.ts'
import {cachedMap} from './streamCache.ts'

type Tile={i:number;j:number}
export type DistrictRows=[number,number,'crowns'|'woodland'|'outerCrowns',string][]
// 20 pages per district, centred on 12 April Street.
const east=(i:number)=>Math.floor((i+10)/20)
const south=(j:number)=>Math.floor((j+14)/20)
export const region=(i:number,j:number)=>east(i)+'_'+south(j)

export function applyDistrict(world:World,rows:DistrictRows){
  for(const [i,j,field,code] of rows)world.at(i,j)[field]=code
}

async function download(url:string):Promise<DistrictRows>{
  const bytes=await cachedMap(url,async()=>{
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),15000)
    try{
      const response=await fetch(url,{signal:controller.signal})
      if(!response.ok)throw Error('District HTTP '+response.status)
      return new Uint8Array(await response.arrayBuffer())
    }finally{clearTimeout(timer)}
  })
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
}

export class DistrictPacks{
  private missing:Map<string,string>
  private pending=new Map<string,Promise<void>>()
  private world:World
  private publish:(rows:DistrictRows)=>void
  constructor(world:World,publish:(rows:DistrictRows)=>void){
    this.world=world
    this.publish=publish
    this.missing=new Map(Object.entries(world.city.regions??{}))
  }
  // The worker and renderer can keep building ready pages while one
  // district is still downloading. Do not allocate promises in that loop.
  ready({i,j}:Tile){
    for(let x=east(i-2);x<=east(i+2);x++)for(let z=south(j-2);z<=south(j+2);z++){
      if(this.missing.has(x+'_'+z))return false
    }
    return true
  }
  // Include neighbouring crowns used for wear, ground cover and stem clearance.
  request({i,j}:Tile,radius=2){
    if(!this.missing.size)return
    let waits:Promise<void>[]|undefined
    for(let x=east(i-radius);x<=east(i+radius);x++)for(let z=south(j-radius);z<=south(j+radius);z++){
      const id=x+'_'+z,url=this.missing.get(id)
      if(!url)continue
      let work=this.pending.get(id)
      if(!work){
        work=download(url).then(rows=>{
          applyDistrict(this.world,rows)
          this.publish(rows)
          this.missing.delete(id)
          this.pending.delete(id)
        })
        this.pending.set(id,work)
        // A background miss retries on demand, without a per-frame retry storm.
        void work.catch(()=>setTimeout(()=>this.pending.delete(id),2000))
      }
      ;(waits??=[]).push(work)
    }
    if(!waits)return
    if(waits.length===1)return waits[0]
    const all=Promise.all(waits).then(()=>{})
    void all.catch(()=>{}) // A speculative request need not be awaited.
    return all
  }
}
