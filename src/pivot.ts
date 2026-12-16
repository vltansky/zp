import {MathUtils} from 'three'
import {strikeRatio} from './stride.ts'
import type {Person} from './footTraffic.ts'

export type Pivot={start:number;angle:number;count:number;elapsed:number;duration:number}
export const turnFraction=(t:number)=>MathUtils.smoothstep(t,.04,.96)
export const settle=.12

export function firstStepPhase(length:number){
  return strikeRatio+.03/length
}

// The idle row has no travel. Compensate its contribution while blending
// into the stride so the right heel moves back by exactly the root travel.
export function firstStepSample(w:Person){
  const length=w.stride.length,initial=firstStepPhase(length)
  const t=w.phase/length
  const correction=w.speed&&w.blend?(t-initial)*(1/w.blend-1):0
  // A sharp bend or an interrupted start can change the blend weight
  // without advancing. Never read the next clip's texture rows.
  return MathUtils.clamp(t+Math.min(.04,correction),.25,.74999)
}

// Split a reversal into two weight transfers per quarter turn. Elapsed
// time owns the rotation, leaving the path distance and walk phase intact.
export function pivotStep(w:Person,angle:number,dt:number){
  if(!w.pivot){
    if(w.edge.crossing||w.speed||w.pause>0||w.blend>0||Math.abs(angle)<.39)return false
    const count=Math.ceil(Math.abs(angle)/(Math.PI/2))
    w.pivot={start:w.heading,angle:angle/count,count,elapsed:0,duration:.36+.17*Math.abs(angle/count)}
  }
  const p=w.pivot
  p.elapsed+=dt
  const steps=MathUtils.clamp((p.elapsed-settle)/p.duration,0,p.count)
  const index=Math.floor(steps)
  w.heading=p.start+p.angle*(index+turnFraction(steps-index))
  const remaining=p.count*p.duration+2*settle-p.elapsed
  w.lead=.32*Math.sign(p.angle)*MathUtils.smoothstep(p.elapsed,0,.21)*MathUtils.smoothstep(remaining,0,.29)
  if(remaining<=0)w.pivot=undefined
  return true
}
