import type {Face,Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'

const mint=0x93afa6,trim=0xd5d6d3,frame=0xb4bfbd,base=0x515752

function entrance(f:Face,c:number,y:number,lod:number){
  f.panel(c,y-.35,5.9,5.8,.16,base)
  for(let i=0;i<4;i++){
    const x=c+(i-1.5)*1.32
    f.panel(x,y-.26,1.31,2.94,.21,trim)
    f.pane(x,y+.93,1.18,1.61,.24,8,0x918f81)
    if(!lod)f.box(x+(i%2?-.48:.48),y+.81,.055,.49,.34,.1,base)
  }
  f.panel(c,y+3.52,3.3,.84,.2,0x281f27)
  f.box(c,y+4.36,6.5,1.32,.28,.19,trim)
  f.text('ЗАПОРІЖЖЯ',c,y+4.42,1.18,.31,0x244e90)
  // Keep the curved brow and shaded soffit continuous across LOD switches.
  const point=(u:number,h:number,d=3.8-.81*u*u):Vertex=>[c+u*7.8,y+h,d]
  for(let i=-6;i<6;i++){
    const l=i/6,r=(i+1)/6
    f.poly(point(l,2.78),point(r,2.78),point(r,3.5),point(l,3.5),trim,i%2?.95:1)
    f.poly(point(l,3.5),point(r,3.5),point(r,3.5,0),point(l,3.5,0),base)
    f.poly(point(l,2.78,0),point(r,2.78,0),point(r,2.78),point(l,2.78),base)
  }
  for(const s of [-1,1]){
    f.box(c+s*7.8,y+2.78,.09,.72,3,3,frame)
    f.box(c+s*3.07,y-.44,.37,3.27,.26,.28,mint)
  }
}

export function busTerminal(f:Face,edge:number,bottom:number,top:number,lod:number,grade:Elevation){
  const w=f.length,c=w/2,front=edge===0,exit=edge===4
  const ground=(x:number)=>grade(f.x+x*f.u,f.z+x*f.v)
  f.panel(c,bottom,w,top-bottom,0,mint)
  f.panel(c,top-1.23,w,.48,.035,trim)
  if(w<6)return
  const n=front?13:Math.max(2,Math.round(w/3.2)),pitch=(w-.42)/n
  for(let i=0;i<n;i++){
    const x=.21+(i+.5)*pitch,y=ground(x)
    if(front&&Math.abs(x-c)<3.3)continue
    const door=exit&&i===Math.floor(n/2),sill=y+(door?-.35:front?.23:.83)
    const h=top-1.74-sill,b=pitch-.46
    f.panel(x,bottom,b,sill-bottom,.04,base)
    f.pane(x,sill,b,h,.06,8+i%4,0x9bb0b2)
    f.panel(x,sill,.084,h,.09,frame)
    for(const t of [.34,.67])f.panel(x,sill+t*h,b,.086,.1,frame)
    if(lod===0){
      f.box(x,sill,b,.086,.16,.15,trim)
      f.panel(x,top-1.7,.032,1.7,.05,base)
    }
  }
  if(front)entrance(f,c,ground(c),lod)
}
