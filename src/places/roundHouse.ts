import {slabRise,stepRise,stepWidth,stepDepth,galleryDoor,galleryBays,galleryDepth as depth,galleryEdge,roundHouseId as id} from '../roundGallery.ts'
import {Face,type Vertex} from '../masonry.ts'
import type {Elevation} from '../types.ts'
import type {Place} from './place.ts'

// "Round house", Nezalezhnoi Ukrainy 31, Sotsmisto (1930s). The horseshoe
// plan is the OSM ring; heights and finishes come from Commons photos listed
// in docs/places/round-house.md.
const block=0x7f7265,joint=0x62574c,pier=0x6c6a66,pierJoint=0x545250,ochre=0xbf9f72,
  slab=0x9a958d,cornice=0x8f8172,door=0x5b4535,roof=0x6f6b66
// The west landing sits 1.4 m above the mean grade. Keep headroom under
// the beams there without changing the cornice or roof clearance.
const H={gallery:4.55,storey:2.85,floors:4,top:16.4,course:.75}
const pitch=3.4

function windows(f:Face,y:number,from:number,lod:number,edge:number,end=0){
  const w=f.length,n=Math.max(1,Math.round(w/pitch))
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    if(end&&(end===1?i!==n-1:i!==0))continue
    for(let k=0;k<H.floors;k++){
      const fy=y+from+k*H.storey+.85
      f.pane(x,fy,1.45,1.75,.02,(edge+i+k)%6,0xdfe3e2)
      if(lod<2)f.box(x,fy-.12,1.65,.12,.12,.15,slab)
    }
  }
}

// At the west end the first paired loggia sits above the doorway, beyond
// a blank return. Elsewhere keep the existing spacing along the curve.
function loggias(f:Face,g:number,lod:number,west:number){
  const w=f.length-.48,c=f.length/2,half=w/2,front=1.13
  for(let k=0;k<H.floors;k++){
    const y=g+k*H.storey
    f.box(c,y-.15,w+.16,.17,front+.07,front+.07,slab,true)
    if(west&&!k&&lod<2){
      for(const t of [-1,0,1]){
        const x=c+t*(half-.2)
        f.box(x,y-.39,.32,.24,1.04,1.06,cornice)
        f.box(x,y-.55,.24,.17,.69,.71,block)
      }
    }
    f.box(c,y,w,.91,front,.14,block,true)
    if(lod<2){
      f.box(c,y+.87,w+.06,.09,front+.045,.23,cornice)
      f.panel(c,y+.14,w-.12,.045,front+.01,joint)
      for(const t of [-1,0,1]){
        const x=c+t*(half-.11)
        f.box(x,y-.19,.25,1.1,front+.035,.22,block)
        f.box(x,y+.94,.18,H.storey-1.08,front-.05,.21,0x948475,true)
        f.box(x,y+H.storey-.53,.28,.4,front,.32,block)
        if(t)f.box(x,y,.16,.91,front-.09,front-.09,block)
      }
    }
    // Only the two photographed stacks have evidence for enclosed bays.
    // Keep an open half on the first level and an open top at the next stack.
    if(!west)continue
    for(const side of [-1,1]){
      if(west===1&&k===0&&side<0||west===2&&k===H.floors-1)continue
      const x=c+side*half/2,width=half-.28,frame=west===2&&k===1?0x773e2f:k===1?0x51463e:0xc1b8a7
      const h=H.storey-1.11
      if(lod===2){
        f.panel(x,y+.95,width,h,1.015,0x596067)
        continue
      }
      f.panel(x,y+.95,width,h,1.015,frame)
      // The enclosure returns to the original wall. Keep its inside face visible
      // from the neighbouring open half as well as the courtyard.
      f.box(c+side*(half-.14),y+.95,.1,h,1.025,1.04,frame,true)
      if(west===1&&!k)f.box(c,y+.95,.09,h,1.025,1.04,frame,true)
      for(let j=0;j<4;j++){
        const px=x+width*((j+.5)/4-.5)
        f.pane(px,y+1,width/4-.065,h-.11,1.04,(k+j+west)%6,0xcdd3d0)
      }
      if(!lod){
        f.box(x,y+.98+h*.69,width,.056,1.09,.08,frame)
        for(let j=-1;j<=1;j++)f.box(x+j*width/4,y+.95,.054,h,1.09,.08,frame)
        if(k===1||west===2&&k===0){
          f.panel(x,y+.2,width,.65,front+.02,frame)
          for(let j=1;j<6;j++)f.panel(x,y+.2+j*.11,width,.014,front+.026,joint)
        }
      }
    }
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
        f.box(x,h,1.48,g-h,-2.68,.34,0xb99b76)
        for(const side of [-1,1])f.box(x+side*.665,h,.15,g-h,-2.64,.39,0xd2b790)
        f.panel(x,h,1.18,2.26,-2.66,0x382921)
        f.panel(x,h+.03,1.07,2.17,-2.65,door)
        f.box(x,h-.08,stepWidth,stepRise+.08,-stepDepth,depth-stepDepth+.02,0x9a8b79)
        if(lod===0){
          f.box(x,h+stepRise-.04,stepWidth+.02,.04,-stepDepth+.018,.12,0xb8a898)
          for(const dy of [.18,1.15])f.panel(x,h+dy,.83,.82,-2.64,0x674530)
          f.box(x+.4,h+.88,.045,.31,-2.55,.12,0x292321)
          f.box(x-.92,h+1.25,.14,.28,-2.89,.12,0x453f38)
        }
      }else{
        // The high square vents sit below the supply pipe, even on the uphill bays.
        const sill=Math.min(h+2.04,g-1.14)
        for(const offset of [-.61,.61]){
          f.box(x+offset,sill,.46,.5,-2.94,.075,0xcdb596)
          f.panel(x+offset,sill+.05,.35,.39,-2.93,0x302922)
        }
      }
    }
  }
  for(let i=0;i<=n;i++){
    if(i===n&&!openR)continue
    const x=i===0&&openL?.45:i===n?w-.45:w*i/n,h=floor(x,-.45)
    f.box(x,bottom,.9,g-bottom,0,.9,pier,true)
    if(lod===2)continue
    f.box(x,h-.1,1,.28,.04,1,0x777067,true)
    f.box(x,g-.48,.94,.16,.075,1,0x918c83,true)
    f.box(x,g-.32,.42,.32,-.82,2.2,0xb59a7b,true)
    if(lod===0){
      f.box(x,g-.65,.044,.13,-2.54,.46,0x443831,true)
      for(let v=h+.61;v<g-.35;v+=.55){
        f.panel(x,v,.91,.026,.008,pierJoint)
        f.poly([x+.46,v,-.91],[x-.46,v,-.91],[x-.46,v+.026,-.91],[x+.46,v+.026,-.91],pierJoint)
      }
    }
  }
  f.panel(w/2,g,w,H.top-H.gallery,0,block,b.stucco,2.4)
  joints(f,y,H.gallery,lod)
  windows(f,y,H.gallery,lod,edge)
  // Identify the two western bays by their mapped ends, independent of ring offset.
  const west=Math.hypot(f.x-10.64,f.z+899.51)<.3?1:Math.hypot(f.x-20.9,f.z+888.5)<.3?2:0
  if(west||(edge%3===1&&f.x>27&&w>=3.2))loggias(f,g,lod,west)
}

// The short returns own only the wall beside the passage below the lintel.
// A full-width panel here seals the opening even if the inner face is recessed.
function wing(f:Face,y:number,bottom:number,lod:number,edge:number,end:number,ground:Elevation){
  const w=f.length,g=y+H.gallery,left=end===1,wall=w-depth
  const centre=wall/2+(left?depth:0),x=left?w-1.7:1.7
  const grade=ground(f.x+x*f.u,f.z+x*f.v)
  f.panel(centre,bottom,wall,grade+.8-bottom,0,0x8e8b86,f.batches.basement,1.6)
  f.panel(centre,grade+.8,wall,g-grade-.8,0,block,f.batches.stucco,2.4)
  f.panel(w/2,g,w,H.top-H.gallery,0,block,f.batches.stucco,2.4)
  f.pane(x,grade+1,1.4,1.58,.02,edge%6,0xdfe3e2)
  windows(f,y,H.gallery,lod,edge,end)
  joints(f,y,H.gallery,lod)
  if(lod===2)return
  f.box(left?depth/2:w-depth/2,g-.14,depth,.19,.07,.28,slab,true)
  if(!left)return
  // Harkusha, September 2017. Only this end shows the exposed gas riser.
  const pipe=0x984b3b,d=depth+.74,base=ground(f.x+d*f.u,f.z+d*f.v)
  f.box(d,base-.12,.105,g-.36-base,.19,.115,pipe,true)
  f.box((d+2.57)/2,g-.54,d-2.47,.11,.19,.115,pipe,true)
  f.box(2.57,g-.54,.11,.11,.19,.28,pipe,true)
  f.box(d,base,.116,.72,.2,.13,0xcf9c30)
  if(!lod){
    for(let h=grade+.8;h<g-.15;h+=.61)f.panel(centre,h,wall,.032,.014,joint)
    // The leading pier shows its narrow side on the courtyard approach.
    for(let h=base+.58;h<g-.3;h+=.56)f.panel(.45,h,.84,.025,.036,pierJoint)
    f.box(.49,g+.19,.16,.16,.17,.2,0xd7ccb4)
    f.box(d,base+.72,.19,.18,.23,.18,0x473630)
    f.box(d-.32,g-.61,.18,.26,.24,.22,0x6b3527)
    for(let k=-3;k<=3;k++)f.box(x+k*.19,grade+1,.025,1.58,.085,.035,0x393435)
    for(let k=1;k<10;k++)f.panel(k*w/10,g,.024,H.top-H.gallery-.7,.012,joint)
  }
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
  windows(f,y,H.gallery,lod,edge)
}

export const place:Place={name:'round-house',buildings:[[id,{shell:({b,building,ring,y,bottom,lod,cap,elevation})=>{
  const n=ring.length
  const inner=ring.map((a,i)=>galleryEdge(a,ring[(i+1)%n]))
  for(let i=0;i<n;i++){
    const a=ring[i],c=ring[(i+1)%n],f=new Face(a,c,b)
    if(inner[i])courtyard(f,y,bottom,lod,i,!inner[(i+n-1)%n],!inner[(i+1)%n],elevation,galleryDoor(building.p,c))
    else if(inner[(i+n-1)%n]||inner[(i+1)%n]){
      wing(f,y,bottom,lod,i,inner[(i+n-1)%n]?1:-1,elevation)
    }else street(f,y,bottom,lod,i)
    // Heavy top cornice on both faces.
    f.box(f.length/2,y+H.top-.7,f.length+.4,.35,.35,.45,cornice)
    f.box(f.length/2,y+H.top-.35,f.length+.8,.35,.7,.8,cornice)
  }
  cap(b,ring,y+H.top,roof)
  return true
}}]]}
