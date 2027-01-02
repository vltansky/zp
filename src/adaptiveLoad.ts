import {fullPeers} from './peerCrowd.ts'

// Scales per-frame CPU and draw-call sinks (cloned multiplayer peers, AI
// traffic/crowd density, simulation substeps, and non-collision tile catch-up)
// in lockstep with FrameBudget's relief level so struggling devices actually
// reclaim headroom toward 60 FPS instead of stalling at relief=3.
export interface LoadProfile {
  readonly relief:number
  readonly peers:number
  readonly density:number
  readonly substeps:number
  readonly driveCap:number
  readonly parkedShare:number
  readonly parkedRange:number
  readonly vehicleLod:number
}

const peerShares=[1,.5,.25,0] as const
const densities=[1,.82,.52,.32] as const
const substepCaps=[3,2,1,1] as const
const driveCaps=[16,10,5,3] as const
const parkedShares=[1,.75,.5,.28] as const
const parkedRanges=[1,.86,.72,.58] as const
const vehicleLods=[1,1.25,1.6,2.1] as const

export function adaptiveLoad(level:number,basePeers=fullPeers):LoadProfile{
  const i=Math.max(0,Math.min(densities.length-1,level|0))
  const share=peerShares[i]
  const peers=share===1?basePeers:share===0?0:Math.max(1,Math.round(basePeers*share))
  return {relief:i,peers,density:densities[i],substeps:substepCaps[i],driveCap:driveCaps[i],
    parkedShare:parkedShares[i],parkedRange:parkedRanges[i],vehicleLod:vehicleLods[i]}
}

export function applyAdaptiveLoad(level:number,traffic:{density:number},foot:{density:number},
  session?:{setPeerLimit(n:number):void},basePeers=fullPeers):LoadProfile{
  const profile=adaptiveLoad(level,basePeers)
  traffic.density=profile.density
  foot.density=profile.density
  session?.setPeerLimit(profile.peers)
  return profile
}

// Automatic fallback from medium (1) to low (0) when a GPU-bound device stays
// pinned at FrameBudget's true floor, with one automatic recovery back to medium
// if sustained headroom returns (capped at one round-trip to prevent oscillation).
export function createQualityFallback(allow:boolean){
  let manual=false,dropped=false,recovered=false
  if(allow&&typeof document!=='undefined'){
    document.addEventListener('change',e=>{
      if(e.isTrusted&&(e.target as HTMLElement|null)?.id==='quality')manual=true
    })
  }
  const apply=(next:0|1,sky:{quality:number;set(reduceOnly?:boolean):void},budget:{reset():void},resize:()=>void)=>{
    sky.quality=next
    sky.set()
    budget.reset()
    const select=typeof document!=='undefined'?document.getElementById('quality') as HTMLSelectElement|null:null
    if(select)select.selectedIndex=next
    resize()
    return true
  }
  return (exhausted:boolean,sky:{quality:number;set(reduceOnly?:boolean):void},budget:{reset():void;headroom?:boolean},resize:()=>void)=>{
    if(!allow||manual)return false
    if(exhausted&&!dropped&&sky.quality===1){
      dropped=true
      return apply(0,sky,budget,resize)
    }
    if(dropped&&!recovered&&budget.headroom&&sky.quality===0){
      recovered=true
      return apply(1,sky,budget,resize)
    }
    return false
  }
}
