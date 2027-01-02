import {distance} from '../../planar.ts'
import type {Point} from '../../types.ts'
import type {Layout} from './gold.ts'

export interface Track{kind:'race';stops:Point[];pace:number;rain:boolean}
export const fresh=():Track=>({kind:'race',stops:[],pace:17,rain:false})
export const isTrack=(d:Layout|Track|undefined):d is Track=>!!d&&'kind' in d&&d.kind==='race'
export const maxStops=12
export function validTrack(d:Track,bounds:number[],draft=false){
  const [x,z,u,v]=bounds
  return d?.kind==='race'&&typeof d.rain==='boolean'&&[12,17,21].includes(d.pace)&&
    Array.isArray(d.stops)&&d.stops.length>=(draft?0:2)&&d.stops.length<=maxStops&&
    d.stops.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&
      p[0]>=x&&p[0]<=u&&p[1]>=z&&p[1]<=v&&(!i||distance(p,d.stops[i-1])>=55))
}
