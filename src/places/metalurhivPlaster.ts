import {Color} from 'three'
import type {Face} from '../masonry.ts'

// The shared limewash cools pale walls. Balance the scan in linear light
// so the original limestone colours survive mip filtering across the road.
export function metalurhivPlaster(f:Face,bottom:number,top:number,tint:number){
  const batch=f.batches.paint,w=f.length
  const colour=new Color(tint)
  colour.r*=1.17
  colour.g*=1.04
  colour.b*=.9
  const pigment=colour.getHex()
  const phase=(f.x*.17+f.z*.23)%1
  for(const [x,y] of [[0,bottom],[w,bottom],[w,top],[0,top]]){
    f.vertex(batch,[x,y,0],pigment,phase+x/6.7,y/8.1,y===top?1.38:1.29)
  }
  batch.quad()
}
