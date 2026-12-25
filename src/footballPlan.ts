import {arenaBarriers,arenaGrade} from './arenaPlan.ts'
import type {Point} from './types.ts'

// East/south metres. The main field follows OSM way 100950791 and the
// municipal M2000 spot heights. The western training enclosure is trapezoidal.
type Field={x:number;z:number;alt:number;angle:number;l:number;b:number;gate:number;small:boolean}
export const fields:Field[]=[
  {x:-161.885,z:-255.585,alt:74,angle:Math.atan2(62.48,80.54),l:51,b:28,gate:16,small:false},
  {x:-108.49,z:-388.605,alt:75.1,angle:Math.atan2(-42.32,82.43),l:46.25,b:25.6,gate:3,small:false},
  {x:-197.33,z:-341.94,alt:73.55,angle:Math.atan2(-40.43,51.36),l:32,b:20.8,gate:0,small:true},
]
export function grounds(x:number,z:number,base:number){
  if(x< -267||x> -31||z< -455||z> -173)return arenaGrade(x,z,base)
  let value=base
  for(const f of fields){
    const a=Math.cos(f.angle),b=Math.sin(f.angle),u=x-f.x,v=z-f.z
    const dist=Math.max(Math.abs(u*a+v*b)-f.l,Math.abs(v*a-u*b)-f.b)
    if(dist>=18)continue
    const t=Math.max(0,(dist-4)/14)
    value+=(f.alt-value)*(1-t*t*(3-2*t))
  }
  return value
}
type Segment=[a:Point,b:Point]
export function fences(f:Field):Segment[]{
  const {l,b,gate}=f
  const edges:Segment[]=[]
  for(const side of [-1,1]){
    edges.push([[-l,b*side],[gate-1.95,b*side]],[[gate+1.95,b*side],[l,b*side]])
    edges.push([[l*side,-b],[l*side,b]])
  }
  return edges
}
export function sportsBarriers(line:(p:Point,q:Point,r:number)=>void){
  arenaBarriers(line)
  for(const f of fields){
    const a=Math.cos(f.angle),b=Math.sin(f.angle)
    const point=(x:number,z:number):Point=>[f.x+x*a-z*b,f.z+x*b+z*a]
    for(const [p,q] of fences(f))line(point(...p),point(...q),.09)
    for(const sign of [-1,1]){
      const x=sign*(f.l-3),w=f.small?2.5:3.66
      for(const v of [-w,w])line(point(x,v),point(x+sign*1.68,v),.067)
      line(point(x+sign*1.68,-w),point(x+sign*1.68,w),.05)
    }
    if(f===fields[0])for(const cx of [3,21])line(point(cx-2.9,29.14),point(cx+2.9,29.14),.39)
    if(f===fields[0])for(const u of [-32,-10,31])line(point(u-8.74,-31.24),point(u+8.74,-31.24),2.05)
  }
}
