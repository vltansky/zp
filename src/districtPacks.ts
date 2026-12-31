import {districtSupport} from './districtTravel.ts'
import {applyGeometry,type GeometryPatch} from './districtGeometry.ts'
import type {Footprint} from './districtBuildings.ts'
import type {Building} from './types.ts'
import type {World} from './geography.ts'
import {cachedMap} from './streamCache.ts'
import {patientFetch} from './retry.ts'

type Tile={i:number;j:number}
export type DistrictRows=(
  | [number,number,'crowns'|'woodland'|'outerCrowns'|'lots',string]
  | [number,number,'geometry',GeometryPatch]
  | [number,number,'footprints',Footprint[]]
  | [number,number,'exterior',Building[]]
)[]
// 8 pages per district, centred on 12 April Street.
const east=(i:number)=>Math.floor((i+4)/8)
const south=(j:number)=>Math.floor((j+8)/8)
export const region=(i:number,j:number)=>east(i)+'_'+south(j)

export function applyDistrict(world:World,rows:DistrictRows){
  for(const [i,j,field,code] of rows){
    if(field==='geometry')applyGeometry(world,i,j,code)
    else if(field==='exterior')world.at(i,j).buildings.push(...code)
    else if(field==='footprints'){
      // The owner, wall, caster and route indexes share the same object.
      for(const [ordinal,id,p] of code){
        const building=world.city.buildings[ordinal]
        if(building.id!==id)throw Error('Mismatched district building')
        building.p=p
      }
      world.invalidateWalls()
    }else world.at(i,j)[field]=code
  }
}

async function download(url:string):Promise<DistrictRows>{
  const bytes=await cachedMap(url,async()=>{
    const controller=new AbortController()
    let timer:ReturnType<typeof setTimeout>|undefined
    try{
      const response=await patientFetch(()=>{
        clearTimeout(timer)
        timer=setTimeout(()=>controller.abort(),15000)
        return fetch(url,{signal:controller.signal})
      })
      // The site has a newer release and no longer keeps this file (newRelease.ts).
      if(response.status===404)globalThis.dispatchEvent?.(new Event('zp-missing'))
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
  ready({i,j}:Tile,radius=districtSupport){
    for(let x=east(i-radius);x<=east(i+radius);x++)for(let z=south(j-radius);z<=south(j+radius);z++){
      if(this.missing.has(x+'_'+z))return false
    }
    return true
  }
  // Include neighbouring crowns used for wear, ground cover and stem clearance.
  request(tile:Tile,radius=districtSupport){
    return this.load(tile,radius,false)
  }
  // The collision margin reaches a new district before the player's tile
  // changes owners. Limit the prediction to one pending download.
  prefetch(tile:Tile){
    return this.load(tile,districtSupport,true)
  }
  private load({i,j}:Tile,radius:number,speculative:boolean){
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
      if(speculative)return work
      ;(waits??=[]).push(work)
    }
    if(!waits)return
    if(waits.length===1)return waits[0]
    const all=Promise.all(waits).then(()=>{})
    void all.catch(()=>{}) // A speculative request need not be awaited.
    return all
  }
}
