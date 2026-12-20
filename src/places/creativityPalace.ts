import * as T from 'three'
import {Face,type Batches} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// City Palace of Children's and Youth Creativity, Zaporizka square 1, by the
// DniproHES. The outer plan is the OSM footprint; the courtyard is OSM inner
// way 142599410, which city.json drops. Colours, heights and the roof
// observatory are estimates from one night photo (docs/places/creativity-palace.md).
const id=2166605
const wall=0x9c8466,plinth=0x7d776e,fascia=0xd4ccbb,band=0xc8bfae,frame=0x3b3d3f,
  paving=0x9a958c,roofTint=0x6f6c66,drum=0xcdc6b8,dome=0xaeb4b8,slit=0x2e3236
const H={plinth:.9,floor:3.3,floors:4,parapet:.9}
const eaves=H.plinth+H.floor*H.floors
// Clockwise as seen from above (x east, z south), so Face normals point into
// the yard; the outer ring runs the other way and its normals point out.
const yard:Point[]=[[-1554.1,-1143.2],[-1517.3,-1143.2],[-1517.3,-1088.1],[-1554.1,-1088.1]]
const observatory:Point=[-1528,-1166],drumRadius=3.4,drumRise=4.5

function ribbons(f:Face,y:number,lod:number,from:number,to:number,skip?:[number,number]){
  // Horizontal ribbon windows: one pane per 1.6 m bay, wall left between bays
  // reads as mullions. Far LOD keeps the same bays and the sill band: wider
  // panes there read as punched windows and the facade popped at the LOD switch.
  const step=1.6,b=f.batches
  for(let k=0;k<H.floors;k++){
    const fy=y+H.plinth+k*H.floor
    for(let x=from+step/2;x<to-step/2+.01;x+=step){
      if(skip&&k<2&&x>skip[0]&&x<skip[1])continue
      f.pane(x,fy+.85,step-.18,1.75,.02,(k*7+Math.floor(x/step))%12,0xd5dcdf)
    }
    f.box((from+to)/2,fy+.62,to-from,.23,.16,.2,band)
    if(lod<2)f.panel((from+to)/2,fy+2.6,to-from,.7,.03,band,b.stucco,2.4)
  }
}

function entrance(f:Face,y:number,lod:number){
  // Two-storey glazed lobby in the middle of the plaza front, under a flat canopy.
  const c=f.length/2,w=18,top=y+H.plinth+2*H.floor
  f.panel(c,y,w+.6,top-y+.3,.04,frame)
  const n=lod===2?4:12
  for(let i=0;i<n;i++)for(let k=0;k<2;k++)
    f.pane(c-w/2+(i+.5)*w/n,y+.15+k*(top-y)/2,w/n-.14,(top-y)/2-.2,.07,(i+k*3)%12,0xc4d0d6)
  f.box(c,y+H.plinth+H.floor-.1,w+4,.45,4,4.2,fascia,true)
  if(lod<2)for(const s of [-1,1])f.box(c+s*(w/2+1.4),y,.45,H.plinth+H.floor-.1,3.6,.45,frame,true)
  f.box(c,y-.3,w+5,.3,5,5.2,plinth,true)
}

function facade(f:Face,y:number,bottom:number,lod:number,front:boolean){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+H.plinth-bottom,0,plinth,b.basement,1.6)
  f.panel(w/2,y+H.plinth,w,eaves-H.plinth,0,wall,b.stucco,2.4)
  // Light top fascia and parapet as on the plaza photo.
  f.box(w/2,y+eaves-.2,w+.3,1.1,.18,.24,fascia)
  f.box(w/2,y+eaves+.9,w,H.parapet-.2,.05,.35,fascia)
  if(w<4)return
  ribbons(f,y,lod,1,w-1,front?[w/2-10,w/2+10]:undefined)
  if(front)entrance(f,y,lod)
}

function yardWall(f:Face,y:number,lod:number){
  const w=f.length,b=f.batches
  f.panel(w/2,y,w,eaves,0,wall,b.stucco,2.4)
  f.box(w/2,y+eaves,w,H.parapet-.2,.05,.3,fascia)
  if(lod<2)ribbons(f,y,lod,1.5,w-1.5)
}

function roof(b:Batches,ring:Point[],y:number,lod:number){
  // Flat roof with the courtyard cut out; triangle indices span outer then hole.
  const buf=b.plain
  const outer=ring.map(([x,z])=>new T.Vector2(x,z)),hole=yard.map(([x,z])=>new T.Vector2(x,z))
  let start=buf.positions.length/3
  for(const [x,z] of [...ring,...yard])buf.vertex(x,y,z,roofTint,0,0)
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(outer,[hole]))buf.indices.push(start+k,start+j,start+i)
  if(lod===2)return
  // Courtyard paving at grade.
  start=buf.positions.length/3
  for(const [x,z] of yard)buf.vertex(x,y-eaves+.04,z,paving,0,0)
  buf.indices.push(start,start+2,start+1,start,start+3,start+2)
}

function observatoryDome(b:Batches,y:number,lod:number){
  const seg=lod===2?12:28,rings=lod===2?3:7,buf=b.plain,[cx,cz]=observatory
  let start=buf.positions.length/3
  for(let i=0;i<=seg;i++){
    const a=i/seg*Math.PI*2
    for(const v of [y,y+drumRise])buf.vertex(cx+Math.cos(a)*drumRadius,v,cz+Math.sin(a)*drumRadius,drum,0,0)
  }
  for(let i=0;i<seg;i++){
    const a=start+i*2,c=a+2
    buf.indices.push(a,a+1,c,c,a+1,c+1)
  }
  // Hemisphere with a dark observing slit along one meridian.
  const r=drumRadius-.1,base=y+drumRise
  start=buf.positions.length/3
  for(let k=0;k<=rings;k++){
    const phi=Math.PI/2*k/rings
    for(let i=0;i<=seg;i++){
      const a=i/seg*Math.PI*2,open=lod<2&&k<rings&&(i===0||i===1||i===seg)
      buf.vertex(cx+Math.cos(a)*r*Math.cos(phi),base+r*Math.sin(phi),cz+Math.sin(a)*r*Math.cos(phi),open?slit:dome,0,0)
    }
  }
  for(let k=0;k<rings;k++)for(let i=0;i<seg;i++){
    const a=start+k*(seg+1)+i,c=a+seg+1
    buf.indices.push(a,c,a+1,a+1,c,c+1)
  }
}

export const place:Place={name:'creativity-palace',buildings:[[id,{shell:({b,ring,y,bottom,lod})=>{
  // The plaza front is the long east edge (outward normal toward +x).
  let front=-1,best=0
  for(let i=0;i<ring.length;i++){
    const f=new Face(ring[i],ring[(i+1)%ring.length],b),score=-f.v*f.length
    if(score>best){best=score;front=i}
  }
  for(let i=0;i<ring.length;i++)facade(new Face(ring[i],ring[(i+1)%ring.length],b),y,bottom,lod,i===front)
  for(let i=0;i<yard.length;i++)yardWall(new Face(yard[i],yard[(i+1)%yard.length],b),y,lod)
  roof(b,ring,y+eaves,lod)
  observatoryDome(b,y+eaves,lod)
  return true
}}]]}
