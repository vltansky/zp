import {Face,type Batches,type Vertex} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

const blue=0x315779,steel=0x516074,cream=0xe5dcc3

// The square lantern sits over the rounded western bay. The roof is not
// a landing pad. Its tip stays within the 3.2 m pitched-roof allowance.
function lantern(b:Batches,p:Point[],y:number,lod:number){
  const [x,z]=p[1],a=z-3.1,c=z+5.4
  const corners:Point[]=[[x-.35,a],[x-.35,c],[x+8.15,c],[x+8.15,a]]
  for(const [i,start] of corners.entries()){
    const f=new Face(start,corners[(i+1)%4],b),w=f.length,r=w/2
    // The eaves cantilever past the circular wall, with a closed soffit.
    if(i===0)f.box(r,y-.16,w+.1,.17,.05,w+.1,steel,true)
    const at=(s:number,t:number,d=0):Vertex=>[s,y+3.15*t,d-r*t]
    const glass=[0xdbc980,0xb6aa78,0xbdae7f,0xe1cf86][i]
    const startIndex=b.plain.positions.length/3
    for(const point of [at(0,0),at(w,0),at(r,1)])f.vertex(b.plain,point,glass,0,0)
    b.plain.indices.push(startIndex,startIndex+1,startIndex+2)
    if(lod===2)continue
    // Five rows, with the vertical bars ending at each sloping arris.
    for(let j=1;j<5;j++){
      const t=j/5,l=r*t
      f.poly(at(l,t,.04),at(w-l,t,.04),at(w-l,t+.018,.04),at(l,t+.018,.04),steel)
    }
    for(let j=1;j<8;j++){
      const s=w*j/8,t=1-Math.abs(s-r)/r
      f.poly(at(s-.04,0,.05),at(s+.04,0,.05),at(s+.04,t,.05),at(s-.04,t,.05),steel)
    }
    for(const s of [0,w])f.poly(at(s-.07,0,.06),at(s+.07,0,.06),at(r+.07,1,.06),at(r-.07,1,.06),steel)
  }
}

// Four short chords in the map describe one continuous two-storey curtain wall.
function curve(f:Face,base:number,top:number,lod:number){
  const w=f.length,r=w/2,h=top-base
  f.panel(r,base,w,h,.025,blue)
  const rows=lod===2?2:8
  for(let j=0;j<rows;j++){
    const y=base+j*h/rows
    f.pane(r,y+.046,w-.075,h/rows-.084,.047,5,j===0||j===rows-1?0x91b8da:0xffffb3)
  }
  if(lod<2)f.panel(r,base,.063,h,.066,blue)
}

export const place:Place={name:'nautilus',buildings:[[1354006765,{facade({b,building,ring,y,top,bottom,lod,elevation}){
  const p=building.p
  if(p.length!==11||ring[0]!==p[10])return false
  lantern(b,p,top,lod)
  for(const [i,a] of ring.entries()){
    const f=new Face(a,ring[(i+1)%ring.length],b),w=f.length,x=w/2
    const base=elevation(f.x+x*f.u,f.z+x*f.v)
    f.panel(x,bottom,w,top-bottom,0,cream,b.paint)
    f.panel(x,bottom,w,base+.43-bottom,.01,0x82776a,b.basement)
    f.box(x,top-.18,w+.08,.2,.09,.13,steel)
    if(a===p[0]||a===p[1]||a===p[2]||a===p[3]||a===p[10]){
      curve(f,y+.44,top-.16,lod)
    }else if(a===p[4]){
      // Inclined glazing beside the bay, beneath the blank upper wall.
      const low=base+.85,high=top-.5,run=w*.62
      const edge=(s:number):Vertex=>[s,high-(high-low)*s/run,.082]
      f.poly([0,low,.06],[run+.13,low,.06],[.13,high,.06],[0,high,.06],blue)
      for(let j=0;j<4;j++){
        const l=.06+j*run/4,r=(j+1)*run/4-.1
        f.poly([l,low+.06,.082],[r,low+.06,.082],edge(r),edge(l),j%2?0x6b8994:0x78969e)
      }
      if(lod<2)for(let j=1;j<5;j++){
        const width=run*(1-j/5)
        f.panel(width/2,low+(high-low)*j/5,width,.055,.095,blue)
      }
      f.pane(w-.89,base+.48,1.6,2.19,.04,5,0x869fb3)
    }else if(a===p[9]){
      // The photographed canopy is on the south side of the glazed bay.
      f.box(x,base+2.82,w+.22,.84,1.36,1.4,cream,true)
      f.panel(x,base,w-.26,2.82,.02,blue)
      for(let j=0;j<4;j++)f.pane((j+.5)*w/4,base+.14,w/4-.16,2.53,.05,5,0x7194ac)
    }else if(w>10){
      f.panel(x,top-2.91,w-1.2,2.13,.03,blue)
      const n=Math.ceil(w/2),step=(w-1.2)/n
      for(let j=0;j<n;j++)f.pane(.6+(j+.5)*step,top-2.82,step-.084,1.95,.05,5,0x83a0aa)
    }
  }
  return true
}}]]}
