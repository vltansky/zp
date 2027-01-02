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

// One-shot automatic fallback from medium (1) to direct-to-screen low (0) when
// a GPU-bound device stays pinned at FrameBudget's absolute floor without a
// manual user preset override.
export function createQualityFallback(allow:boolean){
  let manual=false,done=false
  if(allow&&typeof document!=='undefined'){
    document.addEventListener('change',e=>{
      if(e.isTrusted&&(e.target as HTMLElement|null)?.id==='quality')manual=true
    })
  }
  return (exhausted:boolean,sky:{quality:number;set(reduceOnly?:boolean):void},budget:{reset():void},resize:()=>void)=>{
    if(!allow||manual||done||!exhausted||sky.quality!==1)return false
    done=true
    sky.quality=0
    sky.set()
    budget.reset()
    const select=typeof document!=='undefined'?document.getElementById('quality') as HTMLSelectElement|null:null
    if(select)select.selectedIndex=0
    resize()
    return true
  }
}
