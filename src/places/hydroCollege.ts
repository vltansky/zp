import {column,inward,rake} from '../classicalParts.ts'
import {floorAboveStairToe,riser,tread} from '../entrances.ts'
import {Face,type Vertex} from '../masonry.ts'
import type {Point} from '../types.ts'
import {college,setback,shafts,stair} from './entrances/hydroCollege.ts'
import type {Place} from './place.ts'

const limestone=0xd8cdb6,trim=0xeee7d9,stone=0x9e8d81,roof=0x898786,glass=0x9ba5aa

function hall(f:Face,y:number,lod:number){
  const m=f.length/2
  for(let k=0;k<stair.count;k++){
    const d=stair.landing+k*tread
    f.box(m,y-k*riser-1.5,stair.width+k*stair.flare,1.5,d,k?tread:d,stone)
    if(!lod)f.box(m,y-k*riser-.044,stair.width+k*stair.flare,.044,d+.02,.09,0xc3b198)
  }
  for(const offset of shafts){
    const x=m+offset
    column(f.batches,inward(f,x,setback),y,y+7.91,.52,lod?8:16,trim)
    for(const [h,w] of [[0,1.25],[.16,1.13],[7.7,1.2],[7.87,1.45]])
      f.box(x,y+h,w,.18,setback+w/2,w,trim,true)
  }
  for(let k=-2;k<=2;k++){
    const x=m+k*4.3
    f.box(x,y,2.42,4,.12,.14,k?0x94887b:trim)
    f.panel(x,y+.07,1.7,2.87,.14,trim)
    f.pane(x,y+.14,1.48,2.67,.16,5,k?0x64534f:glass)
    f.panel(x,y+.14,.087,1.98,.18,trim)
    f.panel(x,y+1.95,1.5,.1,.18,trim)
    f.panel(x,y+4.11,2.66,2.94,.15,trim)
    f.pane(x,y+4.21,2.46,2.74,.17,4+k,glass)
    if(!lod){
      f.panel(x,y+4.79,2.5,.072,.19,trim)
      for(const s of [-1,1])f.panel(x+s*.43,y+4.21,.073,2.74,.19,trim)
      if(k)f.box(x,y+3.29,1,.47,.24,.14,limestone)
    }
  }
  const h=y+10.24
  f.box(m,y+8,23.75,2.25,3.19,3.24,limestone,true)
  f.box(m,y+8,24,.31,3.38,3.42,trim)
  f.box(m,h-.34,24.38,.35,3.54,3.59,trim)
  f.poly([m-12,h,3.21],[m+12,h,3.21],[m,h+3.1,3.21],[m,h+3.1,3.21],limestone)
  for(const s of [-1,1]){
    const a=m+Math.min(s*12.3,0),c=a+12.3,l=s<0?h:h+3.12,r=s<0?h+3.12:h
    rake(f,a,l,c,r,.36,3.58,3.69,trim)
    f.poly([a,l+.37,3.59],[c,r+.37,3.59],[c,r+.37,-18.43],[a,l+.37,-18.43],roof)
    if(!lod)for(let i=0;i<16;i++){
      const dx=(i+.5)*.75
      for(const height of [h-.56,h+2.84-dx*.253])f.box(m+s*dx,height,.29,.27,3.51,.35,trim)
    }
  }
}

// The west roof has a square tower. Its three tall lights and the
// circular openings are distinct in the side view (Commons, Bashni 246-1).
function tower(f:Face,h:number,lod:number){
  const a=f.length-14.2,c=f.length-9
  const ring:Point[]=[inward(f,a,-7),inward(f,c,-7),inward(f,c,-12.2),inward(f,a,-12.2)]
  for(const [i,start] of ring.entries()){
    const side=new Face(start,ring[(i+1)%4],f.batches),m=side.length/2
    side.panel(m,h-.1,2*m,16.9,0,limestone,f.batches.stucco)
    for(const y of [h+10.7,h+14.79,h+16.31])side.box(m,y,2*m+.46,.31,.23,.28,trim)
    side.box(m,h+16.62,2*m+1.2,.2,.6,.63,roof)
    for(const x of [m-1.14,m,m+1.14])side.panel(x,h+11.24,.58,3.44,.05,0x49413e)
    for(const dy of [1.12,3.71,6.28])side.panel(m,h+dy,.62,1.12,.05,0x514544)
    const point=(j:number,r:number):Vertex=>[m+r*Math.cos(j*Math.PI/8),h+9.04+r*Math.sin(j*Math.PI/8),.05]
    for(let j=0;j<16;j++){
      side.poly(point(j,.69),point(j+1,.69),point(j,0),point(j,0),0x433e3a)
      side.poly(point(j,.69),point(j,.83),point(j+1,.83),point(j+1,.69),trim)
    }
    side.poly([-.6,h+16.82,.6],[2*m+.6,h+16.82,.6],[m,h+17.25,-m],[m,h+17.25,-m],roof)
  }
}

export const place:Place={name:'hydro-college',buildings:[[college,{shell({building,b,bottom,elevation,lod,cap}){
  const p=building.p,front=new Face(p[17],p[16],b),center=inward(front,front.length/2,0)
  const y=floorAboveStairToe(...center,front.u,front.v,elevation,stair)
  // Retain the four floors on the later rear block and its connector.
  const low=y+9.38,high=y+15.55
  cap(b,p.slice(4,28).reverse(),low,roof)
  cap(b,[...p.slice(0,5),...p.slice(27)].reverse(),high,roof)
  const link=new Face(p[27],p[4],b)
  link.panel(link.length/2,low,link.length,high-low,0,limestone)
  for(const [i,a] of p.entries()){
    const f=new Face(p[(i+1)%p.length],a,b),w=f.length,m=w/2
    const rear=i<4||i>=27,main=i===stair.edge,h=rear?high:main?y+10.24:low
    f.panel(m,bottom,w,y-bottom,0,stone,b.basement)
    f.panel(m,y,w,h-y,0,main?0x948679:limestone,main?b.paint:b.stucco)
    if(main){hall(f,y,lod);continue}
    f.box(m,h-.37,w+.56,.39,.32,.36,trim)
    if(i===19)tower(f,low,lod)
    const n=i===14||i===18?7:Math.floor(w/3.5)
    for(let j=0;j<n;j++){
      const x=(j+.5)*w/n
      if(!rear&&!lod)f.box(x-w/(2*n)+.24,y,.52,9,.17,.18,limestone)
      for(let k=0;k<(rear?4:2);k++){
        const sill=y+(rear?1.64+3.49*k:.96+4.04*k),height=rear?1.87:2.62
        f.panel(x,sill-.1,2.11,height+.2,.05,trim)
        f.pane(x,sill,1.9,height,.07,(j+k)%12,glass)
        if(!lod){f.panel(x,sill,.08,height,.09,trim);f.panel(x,sill+height*.7,1.9,.08,.09,trim)}
      }
    }
  }
  return true
}}]]}
