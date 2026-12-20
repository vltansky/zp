import {Face} from '../masonry.ts'
import type {Point} from '../types.ts'
import type {Place} from './place.ts'

// "Round house", Nezalezhnoi Ukrainy 31, Sotsmisto (1930s). The horseshoe
// plan is the OSM ring; heights and finishes come from Commons photos listed
// in docs/places/round-house.md.
const id=1180255541
// Arc centre fitted to the OSM ring: outer face ~75.6 m, courtyard face
// ~65 m. Edges whose midpoint is inside `split` face the courtyard.
const centre:Point=[63,-937.5],split=70.3
const block=0x7f7265,joint=0x62574c,pier=0x6c6a66,pierJoint=0x545250,ochre=0xbf9f72,
  slab=0x9a958d,cornice=0x8f8172,door=0x5b4535,roof=0x6f6b66
// Gallery storey, upper storeys and the cornice line.
const H={gallery:3.7,storey:3.05,floors:4,top:16.4,course:.75}
const depth=3,pitch=3.4

function windows(f:Face,y:number,from:number,inner:boolean,lod:number,edge:number){
  const w=f.length,n=Math.max(1,Math.round(w/pitch))
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    for(let k=0;k<H.floors;k++){
      const fy=y+from+k*H.storey+.85
      f.pane(x,fy,1.45,1.75,.02,(edge+i+k)%6,0xdfe3e2)
      if(lod<2)f.box(x,fy-.12,1.65,.12,.12,.15,slab)
    }
  }
  // Courtyard face: stacked loggia balconies with solid parapets every third
  // edge (snch-2020-1, harkusha-2017).
  if(!inner||edge%3!==1||w<3.2)return
  for(let k=0;k<H.floors;k++){
    const fy=y+from+k*H.storey
    f.box(w/2,fy-.2,3,.2,1.15,1.15,slab,true)
    if(lod===2)continue
    f.box(w/2,fy,3,1,1.15,.12,block,true)
    for(const s of [-1,1])f.box(w/2+s*1.44,fy,.12,1,1.15,1.1,block)
  }
}

function joints(f:Face,y:number,from:number,lod:number){
  if(lod)return
  const w=f.length
  // Scored large-block render: horizontal courses only. Staggered vertical
  // joints would cost thousands of quads around the ring.
  for(let v=y+from+H.course;v<y+H.top-1;v+=H.course)f.panel(w/2,v,w,.05,.015,joint)
}

function courtyard(f:Face,y:number,bottom:number,lod:number,edge:number,openL:boolean,openR:boolean){
  const w=f.length,b=f.batches,g=y+H.gallery
  // Recessed ochre back wall of the open ground-floor gallery.
  f.panel(w/2,bottom,w+.3,g-bottom,-depth,ochre,b.stucco,2.4)
  f.poly([-.15,g,-depth],[w+.15,g,-depth],[w+.15,g,0],[-.15,g,0],0xb39a78,.6)
  if(lod<2){
    const n=Math.max(1,Math.round(w/pitch))
    for(let i=0;i<n;i++){
      const x=w*(i+.5)/n
      if((edge+i)%4===0)f.box(x,y,1.1,2.3,-depth+.05,.05,door)
      else f.pane(x,y+1.6,.7,.7,-depth+.02,(edge+i)%6,0xc9d0d4)
    }
  }
  // Square rusticated piers flush with the facade carry the upper storeys.
  const n=Math.max(1,Math.round(w/pitch))
  for(let i=0;i<=n;i++){
    if(i===n&&!openR)continue
    const x=Math.min(w-.45,Math.max(.45,w*i/n))
    if(lod===2){f.box(x,bottom,.9,g-bottom,0,.9,pier);continue}
    f.box(x,bottom,.9,g-bottom-.35,0,.9,pier,true)
    f.box(x,g-.35,1.15,.35,.12,1.15,pier)
    if(lod===0)for(let v=y+.55;v<g-.4;v+=.55)f.panel(x,v,.92,.04,.012,pierJoint)
  }
  // Open gallery mouth at the wing ends (harkusha-2017).
  if(openL)f.poly([0,bottom,-depth],[0,bottom,0],[0,g,0],[0,g,-depth],ochre,.82)
  if(openR)f.poly([w,bottom,0],[w,bottom,-depth],[w,g,-depth],[w,g,0],ochre,.82)
  f.panel(w/2,g,w,H.top-H.gallery,0,block,b.stucco,2.4)
  joints(f,y,H.gallery,lod)
  windows(f,y,H.gallery,true,lod,edge)
}

function street(f:Face,y:number,bottom:number,lod:number,edge:number){
  const w=f.length,b=f.batches
  f.panel(w/2,bottom,w,y+.9-bottom,0,0x8e8b86,b.basement,1.6)
  f.panel(w/2,y+.9,w,H.top-.9,0,block,b.stucco,2.4)
  if(lod<2)f.box(w/2,y+.75,w,.15,.1,.12,slab)
  joints(f,y,.9,lod)
  // Ground storey windows sit lower than the gallery floor line.
  const n=Math.max(1,Math.round(w/pitch))
  for(let i=0;i<n;i++)f.pane(w*(i+.5)/n,y+1.4,1.45,1.6,.02,(edge+i)%6,0xdfe3e2)
  windows(f,y,H.gallery,false,lod,edge)
}

const inside=(a:Point,c:Point)=>Math.hypot((a[0]+c[0])/2-centre[0],(a[1]+c[1])/2-centre[1])<split

export const place:Place={name:'round-house',buildings:[[id,{shell:({b,ring,y,bottom,lod,cap})=>{
  const n=ring.length
  const inner=ring.map((a,i)=>inside(a,ring[(i+1)%n]))
  for(let i=0;i<n;i++){
    const a=ring[i],c=ring[(i+1)%n],f=new Face(a,c,b)
    if(inner[i])courtyard(f,y,bottom,lod,i,!inner[(i+n-1)%n],!inner[(i+1)%n])
    else street(f,y,bottom,lod,i)
    // Heavy top cornice on both faces.
    f.box(f.length/2,y+H.top-.7,f.length+.4,.35,.35,.45,cornice)
    f.box(f.length/2,y+H.top-.35,f.length+.8,.35,.7,.8,cornice)
  }
  cap(b,ring,y+H.top,roof)
  return true
}}]]}
