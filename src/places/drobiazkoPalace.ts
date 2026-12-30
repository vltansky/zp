import {arch} from '../april.ts'
import {Face} from '../masonry.ts'
import {column,inward,rake} from '../classicalParts.ts'
import {disc,strip} from '../fittings.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// Drobiazko Palace of Culture, Hoholia 118, a university building in 2015
// (issue #248). Six columns carry a frieze with the university's name and a
// pediment. Proportions come from two front photographs, the plan from OSM.
// See docs/places/culture-palaces.md for sources and guesses.
const id=165373102
type Lod=0|1|2
const wall=0xe9dccb,white=0xf3f0e8,plinth=0xa79f94,roof=0x8a5f4c,flat=0x746a63,letter=0x2c3d78,door=0x5a3b2c
const H={floor:.8,capital:8.6,frieze:9.1,cornice:10.6,eave:11.1,ridge:14.7,wing:9.3}
const pitch=3.2,half=2.5*pitch
const near=(a:Point,x:number,z:number)=>Math.hypot(a[0]-x,a[1]-z)<.3
const isFront=(a:Point,c:Point)=>near(a,4571.88,2585)&&near(c,4550.67,2560.34)||near(c,4571.88,2585)&&near(a,4550.67,2560.34)

function side(f:Face,y:number,bottom:number,lod:Lod,seed:number){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.floor-bottom,0,plinth,b.basement,1.4)
  f.panel(w/2,y+H.floor,w,H.wing-H.floor,0,wall,b.stucco,2.4)
  f.box(w/2,y+H.wing-.4,w+.3,.4,.35,.4,white)
  const n=Math.round((w-1.2)/3.6)
  for(let i=0;i<n;i++)for(const j of [0,1]){
    const x=.6+(i+.5)*(w-1.2)/n,sill=y+(j?5.6:1.7)
    f.roomWindow(x,sill,1.5,2.2,.03,(seed*5+i*3+j)%12)
    if(lod<2)f.box(x,sill-.12,1.8,.12,.14,.18,white)
  }
}

// The blind round-headed niche below each upper window beside the columns.
function niche(f:Face,x:number,y:number,lod:Lod){
  arch(f,x,y,2.2,2.5,0,lod)
  f.panel(x,y-.02,2.2,2.54,.09,0xf7f2ea)
  const n=lod===2?6:12
  for(let i=0;i<n;i++){
    const p=(k:number):[number,number,number]=>[x+1.1*Math.cos(k*Math.PI/n),y+2.5+1.1*Math.sin(k*Math.PI/n),.11]
    f.poly([x,y+2.5,.11],p(i),p(i+1),[x,y+2.5,.11],0xf7f2ea)
  }
}

function front(f:Face,y:number,bottom:number,grade:number,lod:Lod){
  const w=f.length,c=w/2,b=f.batches,deep=-2.4,edge=half+.9
  f.panel(c,bottom,w,y+H.floor-bottom,0,plinth,b.basement,1.4)
  for(const s of [-1,1]){
    const span=c-edge,x=c+s*(edge+span/2)
    f.panel(x,y+H.floor,span,H.wing-H.floor,0,wall,b.stucco,2.4)
    f.box(x,y+H.wing-.45,span+.3,.45,.4,.45,white)
    f.box(c+s*(c-.45),y+H.floor-.2,.9,H.wing-H.floor-.2,.2,.25,white)
    f.roomWindow(x-s*.3,y+5.7,1.5,2.1,.03,s+4)
    if(lod<2)niche(f,x-s*.3,y+1.1,lod)
    // Return walls of the recess behind the columns.
    const q=c+s*edge,m=y+H.floor,t=y+H.frieze
    if(s<0)f.poly([q,m,deep],[q,m,0],[q,t,0],[q,t,deep],wall,.8)
    else f.poly([q,m,0],[q,m,deep],[q,t,deep],[q,t,0],wall,.8)
  }
  // Recess: glazed upper storey over three doors and two windows.
  f.panel(c,y+H.floor,2*edge,H.frieze-H.floor,deep,wall,b.stucco,2.4,.86)
  f.box(c,y+H.floor-.12,2*edge,.12,.02,2.44,0xb7aea2)
  for(let i=-2;i<=2;i++){
    const x=c+i*pitch,leaf=Math.abs(i)<2
    f.pane(x,y+5.3,1.7,2.2,deep+.05,i+5,0xb9c4c8)
    if(leaf){
      f.box(x,y+H.floor,1.9,3,deep+.1,.1,door)
      f.pane(x,y+H.floor+.9,1.4,1.9,deep+.12,2,0x7f8a8c)
    }else f.pane(x,y+1.8,1.7,2,deep+.05,i+6,0xb9c4c8)
    if(lod===2)continue
    // Upper lights have shallow curved heads; reliefs fill the band below.
    for(let k=0;k<6;k++){
      const at=(j:number):[number,number,number]=>[x-.85+1.7*j/6,y+7.5+.35*Math.sin(j*Math.PI/6),deep+.05]
      f.poly([x-.85+1.7*k/6,y+7.5,deep+.05],[x-.85+1.7*(k+1)/6,y+7.5,deep+.05],at(k+1),at(k),0x4a5357)
    }
    f.box(x,y+4.15,1.8,.85,deep+.06,.06,0xdcd3c6)
    if(lod===0){
      for(const s of [-1,1])f.box(x+s*.9,y+5.3,.09,2.2,deep+.12,.08,white)
      f.box(x,y+5.3,.06,2.3,deep+.09,.05,white)
      disc(f,x,y+4.57,.3,white,deep+.09)
      for(const s of [-1,1])strip(f,x+s*.3,y+4.5,x+s*.8,y+4.75,deep+.09,.12,white)
    }
  }
  const sides=lod===2?6:14
  for(let i=0;i<6;i++){
    const x=c-half+i*pitch
    f.box(x,y+H.floor-.1,1.25,.35,.05,1.25,white,true)
    column(b,inward(f,x,-.575),y+H.floor+.2,y+H.capital-.5,.47,sides,white)
    f.box(x,y+H.capital-.55,1.15,.6,0,1.15,white,true)
    if(lod===0)for(const s of [-1,1])f.box(x+s*.5,y+H.capital-.8,.24,.4,.08,.3,white)
  }
  // Entablature with the blue name, dentils, then the pediment.
  const wide=2*edge
  f.box(c,y+H.capital,wide,H.frieze-H.capital,.1,2.5,white)
  f.box(c,y+H.frieze,wide,H.cornice-H.frieze,.02,2.42,white)
  f.box(c,y+H.cornice,wide+1,H.eave-H.cornice,.6,3,white)
  if(lod===0)for(let x=c-edge;x<=c+edge;x+=.42)f.box(x,y+H.cornice-.18,.2,.2,.35,.35,white)
  f.text('ЗАПОРІЗЬКИЙ  НАЦІОНАЛЬНИЙ  УНІВЕРСИТЕТ',c,y+H.frieze+.35,.74,.06,letter)
  const base=y+H.eave,peak=y+H.ridge
  f.poly([c-edge,base,.02],[c+edge,base,.02],[c,peak,.02],[c,peak,.02],0xe6d5c6)
  rake(f,c-edge-.5,base-.1,c,peak,.5,.6,.65,white)
  rake(f,c,peak,c+edge+.5,base-.1,.5,.6,.65,white)
  if(lod<2){
    // The relief is read only as an oval shield between two sprays.
    disc(f,c,base+1.35,.85,white,.08)
    disc(f,c,base+1.35,.6,0xd9cdbd,.1)
    for(const s of [-1,1])for(const [r,h] of [[1.9,.35],[1.5,.8],[1.1,1.7]] as const)strip(f,c+s*.5,base+.6,c+s*r,base+h+.3,.09,.26,white)
  }
  // The square lies below the mean grade of the long building, so the stair
  // is counted from the local ground.
  const n=Math.max(2,Math.min(9,Math.round((y+H.floor-grade)/.17)))
  for(let k=1;k<n;k++){
    const d=.32*k,top=y+H.floor-(y+H.floor-grade)*k/n
    f.box(c,bottom,wide,top-bottom,d,d,k%2?0xb9b2a8:0xc4bdb2)
  }
}

export const place:Place={name:'drobiazko-palace',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap,elevation})=>{
  let portico:Face|undefined
  for(let i=0;i<ring.length;i++){
    const a=ring[i],c=ring[(i+1)%ring.length],f=new Face(a,c,b)
    if(isFront(a,c))front(portico=f,y,bottom,elevation(...inward(f,f.length/2,1.5)),lod)
    else side(f,y,bottom,lod,i)
  }
  if(!portico)return false
  cap(b,ring,y+H.wing,flat)
  // The hall runs back from the portico to the far wall under a tiled roof.
  const f=portico,c=f.length/2,edge=half+.9,depth=-55.5,e=y+H.eave,r=y+H.ridge
  for(const s of [-1,1]){
    const g=new Face(inward(f,c+s*edge,s<0?depth:0),inward(f,c+s*edge,s<0?0:depth),b)
    g.panel(g.length/2,y+H.wing-.2,g.length,H.eave-H.wing+.2,0,wall,b.stucco,2.4)
    if(lod<2)g.box(g.length/2,e-.4,g.length,.4,.4,.4,white)
  }
  const back=new Face(inward(f,c+edge,depth),inward(f,c-edge,depth),b),l=back.length
  back.panel(l/2,y+H.wing-.2,l,H.eave-H.wing+.2,0,wall,b.stucco,2.4)
  back.poly([0,e,0],[l,e,0],[l/2,r,0],[l/2,r,0],wall)
  f.poly([c-edge-.5,e-.1,0],[c,r+.45,0],[c,r+.45,depth-.4],[c-edge-.5,e-.1,depth-.4],roof,.92)
  f.poly([c,r+.45,0],[c+edge+.5,e-.1,0],[c+edge+.5,e-.1,depth-.4],[c,r+.45,depth-.4],roof,.82)
  return true
}}]]}
