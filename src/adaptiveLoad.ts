import {fullPeers} from './peerCrowd.ts'

// Scales per-frame CPU and draw-call sinks (cloned multiplayer peers, AI
// traffic/crowd density, simulation substeps, and non-collision tile catch-up)
// in lockstep with FrameBudget's relief level so struggling devices actually
// reclaim headroom toward 60 FPS instead of stalling at relief=3.
export interface LoadProfile {
  readonly peers:number
  readonly density:number
  readonly substeps:number
  readonly driveCap:number
}

const peerShares=[1,.5,.25,0] as const
const densities=[1,.82,.65,.5] as const
const substepCaps=[3,2,1,1] as const
const driveCaps=[16,10,6,5] as const

export function adaptiveLoad(level:number,basePeers=fullPeers):LoadProfile{
  const i=Math.max(0,Math.min(densities.length-1,level|0))
  const share=peerShares[i]
  const peers=share===1?basePeers:share===0?0:Math.max(1,Math.round(basePeers*share))
  return {peers,density:densities[i],substeps:substepCaps[i],driveCap:driveCaps[i]}
}

export function applyAdaptiveLoad(level:number,traffic:{density:number},foot:{density:number},
  session?:{setPeerLimit(n:number):void},basePeers=fullPeers):LoadProfile{
  const profile=adaptiveLoad(level,basePeers)
  traffic.density=profile.density
  foot.density=profile.density
  session?.setPeerLimit(profile.peers)
  return profile
}
