import {slabRise,stepRise,stepWidth,stepDepth,galleryDoor,galleryBays,galleryDepth as depth,galleryEdge,roundHouseId as id} from '../roundGallery.ts'
import {Face,type Vertex} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'

// "Round house", Nezalezhnoi Ukrainy 31, Sotsmisto (1930s). The horseshoe
// plan is the OSM ring; heights and finishes come from Commons photos listed
// in docs/places/round-house.md.
const block=0x7f7265,joint=0x62574c,pier=0x6c6a66,pierJoint=0x545250,ochre=0xbf9f72,
  slab=0x9a958d,cornice=0x8f8172,door=0x5b4535,roof=0x6f6b66
// Gallery storey, upper storeys and the cornice line.
const H={gallery:3.7,storey:3.05,floors:4,top:16.4,course:.75}
const pitch=3.4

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

function courtyard(f:Face,y:number,bottom:number,lod:number,edge:number,openL:boolean,openR:boolean,height:Elevation,entry:number|undefined){
  const w=f.length,b=f.batches,g=y+H.gallery,n=galleryBays(w)
  // Terrain drops over two metres along the arc. Keep the soffit level
  // but sample each end of the paving so every entrance meets the walk.
  const floor=(x:number,d:number)=>height(f.x+x*f.u-d*f.v,f.z+x*f.v+d*f.u)+slabRise
  const point=(x:number,d:number):Vertex=>[x,floor(x,d),d]
  const l=openL?0:-.23,r=openR?w:w+.23
  f.panel((l+r)/2,bottom,r-l,g-bottom,-depth,ochre,b.stucco,2.4)
  f.poly([l,g,-depth],[r,g,-depth],[w,g,0],[0,g,0],0xc9aa89,.75)
  f.poly(point(0,.12),point(w,.12),point(r,-depth),point(l,-depth),0x95867a)
  f.poly([0,bottom,.12],[w,bottom,.12],point(w,.12),point(0,.12),0x75675b)
  if(lod===0){
    // Short scored joints break up the concrete without a second material.
    for(let k=1;k<8;k++){
      const x=w*k/8
      const seam=(a:number,d:number):Vertex=>[a,floor(a,d)+.009,d]
      f.poly(seam(x,.1),seam(x+.016,.1),seam(x+.016,-3),seam(x,-3),0x675c52)
    }
    f.poly([0,floor(0,-2.96),-2.96],[w,floor(w,-2.96),-2.96],
      [w,floor(w,-2.96)+.14,-2.96],[0,floor(0,-2.96)+.14,-2.96],0x776350)
  }
  if(lod<2){
    f.box(w/2,g-.33,w,.33,-.016,.82,0x90725c,true)
    f.box((l+r)/2,g-.54,r-l,.068,-2.57,.068,0x623529,true)
    for(let i=0;i<n;i++){
      const x=w*(i+.5)/n,h=floor(x,-depth)
      if(entry!==undefined&&Math.abs(w-x-entry)<.01){
        f.box(x,h,1.48,2.5,-2.68,.34,0xb99b76)
        f.panel(x,h,1.18,2.26,-2.66,0x382921)
        f.panel(x,h+.03,1.07,2.17,-2.65,door)
        f.box(x,h-.08,stepWidth,stepRise+.08,-stepDepth,.83,0x9a8b79)
        if(lod===0){
          for(const dy of [.18,1.15])f.panel(x,h+dy,.83,.82,-2.64,0x674530)
          f.box(x+.4,h+.88,.045,.31,-2.55,.12,0x292321)
          f.box(x-.92,h+1.25,.14,.28,-2.89,.12,0x453f38)
        }
      }else{
        f.pane(x,h+1.71,.58,.78,-depth+.02,(edge+i)%6,0xb9aba0)
        f.box(x,h+1.65,.74,.065,-2.86,.15,0x98836d)
      }
    }
  }
  for(let i=0;i<=n;i++){
    if(i===n&&!openR)continue
    const x=i===0&&openL?.45:i===n?w-.45:w*i/n,h=floor(x,-.45)
    f.box(x,bottom,.9,g-bottom,0,.9,pier,true)
    if(lod===2)continue
    f.box(x,h-.1,1,.28,.04,1,0x777067,true)
    f.box(x,g-.32,.42,.32,-.82,2.2,0xb59a7b,true)
    if(lod===0){
      f.box(x,g-.65,.044,.13,-2.54,.46,0x443831,true)
      for(let v=h+.61;v<g-.35;v+=.55){
        f.panel(x,v,.91,.026,.008,pierJoint)
        f.poly([x+.46,v,-.91],[x-.46,v,-.91],[x-.46,v+.026,-.91],[x+.46,v+.026,-.91],pierJoint)
      }
    }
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

export const place:Place={name:'round-house',buildings:[[id,{shell:({b,building,ring,y,bottom,lod,cap,elevation})=>{
  const n=ring.length
  const inner=ring.map((a,i)=>galleryEdge(a,ring[(i+1)%n]))
  for(let i=0;i<n;i++){
    const a=ring[i],c=ring[(i+1)%n],f=new Face(a,c,b)
    if(inner[i])courtyard(f,y,bottom,lod,i,!inner[(i+n-1)%n],!inner[(i+1)%n],elevation,galleryDoor(building.p,c))
    else street(f,y,bottom,lod,i)
    // Heavy top cornice on both faces.
    f.box(f.length/2,y+H.top-.7,f.length+.4,.35,.35,.45,cornice)
    f.box(f.length/2,y+H.top-.35,f.length+.8,.35,.7,.8,cornice)
  }
  cap(b,ring,y+H.top,roof)
  return true
}}]]}
