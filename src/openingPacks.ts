import {cachedMap} from './streamCache.ts'
import {device} from './deviceProfile.ts'
import {prepareSobornyiTrees} from './sobornyiTrees.ts'
import {inSlices} from './startupWork.ts'
import {World} from './geography.ts'
import type {City} from './types.ts'
import type {Survey} from './treeSurvey.ts'

type Strip=Pick<City,'roads'|'buildings'|'areas'|'items'> & Pick<Survey,'pages'>
type Packs={bounds:City['bounds'];urls:string[];order:Record<keyof Strip,string>}
type Opening=City & {packs?:Packs}
type Driver={x:number;z:number;yaw:number;speed:number}

// Prepare a separate snapshot. The live world's spatial indexes, terrain
// and collision bounds must stay in agreement throughout a pending fetch.
function expand(city:Opening,packs:Packs,sides:(Strip|undefined)[]):City{
  const centre:Strip={...city,pages:city.trees!.pages}
  const parts=[centre,...sides]
  function rows<K extends keyof Strip>(key:K){
    const used=parts.map(()=>0),result=[]
    for(const digit of packs.order[key]){
      const i=Number(digit),part=parts[i]
      if(!part)continue
      const record=part[key][used[i]++]
      if(!record)throw Error('Missing opening district record')
      result.push(record)
    }
    for(const [i,part] of parts.entries()){
      if(part&&part[key].length!==used[i])throw Error('Unexpected opening district records')
    }
    return result as Strip[K]
  }
  const bounds:City['bounds']=[...city.bounds]
  for(let i=0;i<4;i++)if(sides[i])bounds[i]=packs.bounds[i]
  return {places:city.places,terrain:city.terrain,bounds,roads:rows('roads'),buildings:rows('buildings'),
    items:rows('items'),areas:rows('areas'),trees:{pages:rows('pages'),nodes:[]}}
}

export function openingPacks(city:Opening,mobile=device.mobile){
  const packs=city.packs,controller=new AbortController()
  const {signal}=controller
  const sides:(Strip|undefined)[]=Array(4).fill(undefined)
  const requested=new Set<number>()
  const prefetched=new Map<number,Promise<Uint8Array<ArrayBuffer>|undefined>>()
  const predict=mobile&&!(navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData
  async function request(url:string){
    const response=await fetch(url,{signal})
    if(!response.ok||!response.body)throw Error('Opening district HTTP '+response.status)
    return response.body
  }
  function binary(url:string){
    return cachedMap(url,async()=>new Uint8Array(await new Response(await request(url)).arrayBuffer()))
  }
  let busy=false,ready:World|undefined
  async function load(i:number,manifest:Packs){
    busy=true
    requested.add(i)
    try{
      const url=manifest.urls[i]
      const bytes=mobile?(await prefetched.get(i)??await binary(url)):undefined
      prefetched.delete(i)
      if(signal.aborted)return
      const body=bytes?new Blob([bytes]).stream():await request(url)
      const stream=body.pipeThrough(new DecompressionStream('gzip'))
      const strip=await new Response(stream).json()
      if(!strip)throw Error('Empty opening district')
      sides[i]=strip
      if(signal.aborted)return
      const next=await World.background(expand(city,manifest,sides))
      // The first street draw normally computes all inferred rows. Let
      // those searches yield too, before swapping the player's world.
      if(!signal.aborted)await inSlices(prepareSobornyiTrees(next))
      if(!signal.aborted)ready=next
    }catch(error){
      // Keep the last safe boundary. The full survey is already in flight.
      sides[i]=undefined
      if(!signal.aborted)console.warn('Opening district unavailable',error)
    }finally{busy=false}
  }
  return {
    update(p:Driver){
      if(!packs||busy||signal.aborted)return
      if(ready){
        const next=ready
        ready=undefined
        return next
      }
      if(requested.size===4)return
      // Predict six seconds ahead, including reverse. Keep a small margin
      // for a turn or a stationary driver at a boundary.
      const dx=Math.sin(p.yaw)*p.speed,dz=-Math.cos(p.yaw)*p.speed
      const [l,t,r,b]=city.bounds
      const gaps=[p.x-l+dx*6,p.z-t+dz*6,r-p.x-dx*6,b-p.z-dz*6]
      let side=-1,closest=45
      for(let i=0;i<4;i++)if(!requested.has(i)&&gaps[i]<closest){
        closest=gaps[i]
        side=i
      }
      if(side>=0)void load(side,packs)
      else if(predict&&Math.abs(p.speed)>3){
        // Fetch only compressed strips until the normal six-second boundary.
        // At diagonal approaches both sides may be needed. A failed prediction
        // gets one fresh attempt when the strip becomes necessary.
        const ahead=[p.x-l+dx*10,p.z-t+dz*10,r-p.x-dx*10,b-p.z-dz*10]
        for(let i=0;i<4;i++)if(ahead[i]<45&&!requested.has(i)&&!prefetched.has(i)){
          prefetched.set(i,binary(packs.urls[i]).catch(()=>undefined))
        }
      }
    },
    stop(){controller.abort();prefetched.clear();ready=undefined}
  }
}
