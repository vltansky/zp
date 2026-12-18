import type {Building,Point} from './types.ts'

// Clockwise on the city map (z south). Offsets in metres from the original
// way, before the renderer reverses it. Negative starts count from the end.
type Section=readonly [edge:number,start:number,inset:number,width:number,depth:number,rows:number,columns:number]
const sections=new Map<number,Section>([
  [127596107,[0,.13,.12,11.5,11.6,2,3]],
  [163557387,[1,.13,.1,20.8,9.72,1,6]],
  [163553688,[18,1.2,.18,20.4,11.65,1,5]],
  [163552835,[3,10,.16,57,10.4,1,17]],
  [163553744,[1,2.6,2.1,41.6,10,1,13]],
  [163552843,[16,.1,.12,8.54,9.6,2,3]],
  [162775557,[5,-11.6,.12,11.48,11.35,2,3]]
])

export function avenueRoof({id,p}:Building){
  const section=sections.get(id)
  if(!section)return
  const [edge,start,inset,width,depth,rows,columns]=section
  const [x,z]=p[edge],[a,b]=p[(edge+1)%p.length]
  const length=Math.hypot(a-x,b-z),u=(a-x)/length,v=(b-z)/length
  const corner=(i:number,j:number):Point=>{
    const s=(start<0?length:0)+start+i*width,t=inset+j*depth
    return [x+s*u-t*v,z+s*v+t*u]
  }
  return {rows,columns,ring:[corner(0,0),corner(1,0),corner(1,1),corner(0,1)]}
}
