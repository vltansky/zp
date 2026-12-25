import {size} from './grid.ts'
import {climbs,type Climb} from './fenceClimb.ts'
import type {Cell} from './geography.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

// Street fences of the private districts, estimated by data/home_survey.py.
// One block per span and one per post: a street of them adds no draw calls.
// Spans this close to a seam are stored on both pages.
export const lotReach=4
type Style={tone:number;post:number;height:number;bay:number;depth:number
  slats?:number;diamond?:number;base?:number;cap?:number}
const welded=(tone:number,post:number,height=1.4,diamond?:number):Style=>({tone,post,height,bay:2.2,depth:.04,diamond})
const pickets=(tone:number,post:number,height:number):Style=>({tone,post,height,bay:2.4,depth:.03,slats:7})
// Kinds seen in photographs of Zaporizhzhia's private streets: welded sheet
// with a painted diamond, concrete panels, asbestos sheet, faded pickets, slag
// block, later profiled sheet and brick on a stone footing. See
// docs/places/home-survey.md. Which house has which is an estimate.
const styles:Style[]=[
  welded(0x75857b,0x4c5c55,1.4,0x4c5c55),welded(0x7d8d97,0x54656f,1.35,0x54656f),
  {tone:0xaaa69c,post:0x98948a,height:1.7,bay:2.6,depth:.09},
  welded(0x9a9c97,0x5f6663,1.5),
  {tone:0x9b9a93,post:0x6b5a48,height:1.5,bay:1.7,depth:.05},
  welded(0x5c7a62,0x4b6451,1.4,0x9dab95),
  pickets(0x6f5140,0x5f4538,1.1),pickets(0x74876b,0x5f7059,1.2),
  {tone:0x3f5a48,post:0x4a4a45,height:1.8,bay:2.5,depth:.05},
  {tone:0x633a32,post:0x4a4a45,height:1.8,bay:2.5,depth:.05},
  {tone:0xcdb27c,post:0xc4a872,height:1.95,bay:3.2,depth:.14,base:0x86837b,cap:0x7a4238},
  {tone:0xb29a79,post:0xa58c6b,height:1.45,bay:2.8,depth:.2,cap:0x8d7a5f},
  welded(0x7a5a4a,0xa98f74),
  pickets(0x7d95a2,0x627986,1.15),
  {tone:0x8f8b83,post:0x827e77,height:1.6,bay:3,depth:.2},
  {tone:0xa3a29b,post:0x7a7770,height:1.45,bay:1.7,depth:.05}
]
type Segment=[x:number,z:number,u:number,v:number]
// `gate` holds the car gate and `wicket` the opening beside it, as shares of
// the span. A wicket always stands open: without one a block fenced on every
// street would trap whoever lands inside.
export type Lot={x:number;z:number;u:number;v:number;style:number;gate?:[number,number];wicket?:[number,number];solid:Segment[]}
const gateHalf=1.6,wicketWidth=1.25
function lot(x:number,z:number,u:number,v:number,style:number,gated:boolean):Lot{
  if(!gated)return {x,z,u,v,style,solid:[[x,z,u,v]]}
  const length=Math.hypot(u-x,v-z),half=gateHalf/length,door=wicketWidth/length
  const mid=Math.max(half+.02,Math.min(.98-half-door,style%2?.25:.68))
  const gate:[number,number]=[mid-half,mid+half],wicket:[number,number]=[mid+half,Math.min(1,mid+half+door)]
  const at=(t:number)=>[x+(u-x)*t,z+(v-z)*t] as const
  return {x,z,u,v,style,gate,wicket,solid:[[x,z,...at(wicket[0])],[...at(wicket[1]),u,v]]}
}
const decoded=new WeakMap<Cell,{code:string;lots:Lot[]}>()
export function lots(cell:Cell):Lot[]{
  const code=cell.lots
  if(!code)return []
  const old=decoded.get(cell)
  if(old?.code===code)return old.lots
  const bytes=Uint8Array.from(atob(code),c=>c.charCodeAt(0)),view=new DataView(bytes.buffer),list:Lot[]=[]
  const at=(k:number,origin:number)=>origin*size+view.getInt16(k,true)/10
  for(let k=0;k<bytes.length;k+=9)list.push(lot(at(k,cell.i),at(k+2,cell.j),at(k+4,cell.i),at(k+6,cell.j),bytes[k+8]&15,bytes[k+8]>15))
  decoded.set(cell,{code,lots:list})
  return list
}

export function lotBlocked(cell:Cell,x:number,z:number,radius:number,climb?:Climb){
  const reach=radius+.06
  // Gates stand a little taller than their fence.
  for(const {solid,style,gate} of lots(cell))for(const [a,b,u,v] of solid){
    if(x<Math.min(a,u)-reach||x>Math.max(a,u)+reach||z<Math.min(b,v)-reach||z>Math.max(b,v)+reach)continue
    const dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)))
    if(Math.hypot(x-a-dx*t,z-b-dz*t)<reach&&!climbs(climb,styles[style].height+(gate?.22:.06)))return true
  }
  return false
}

export function drawLots(batch:Batch,cell:Cell,height:Elevation,lod:number){
  if(lod>1)return
  for(const {x,z,u,v,style,gate,wicket} of lots(cell)){
    // The midpoint owns the span, so a seam never draws it twice.
    if(Math.floor((x+u)/2/size)!==cell.i||Math.floor((z+v)/2/size)!==cell.j)continue
    const look=styles[style]
    if(!gate||!wicket){run(batch,x,z,u,v,look,false,height,lod);continue}
    const at=(t:number)=>[x+(u-x)*t,z+(v-z)*t] as const
    run(batch,x,z,...at(gate[0]),look,false,height,lod)
    run(batch,...at(gate[0]),...at(gate[1]),look,true,height,lod)
    if(wicket[1]<.995)run(batch,...at(wicket[1]),u,v,look,false,height,lod)
    if(lod)continue
    // The wicket leaf, swung into the yard: the road lies right of the span.
    const [a,b]=at(wicket[1]),turn=Math.atan2(v-z,u-x)+Math.PI-1.15-(style%5)*.09
    const w=wicketWidth-.12,cx=a+Math.cos(turn)*w/2,cz=b+Math.sin(turn)*w/2,h=look.height
    batch.block(cx,height(cx,cz)+h/2+.04,cz,w,h-.06,.05,look.tone,-turn)
    batch.block(a,height(a,b)+h/2+.03,b,.12,h+.06,.12,look.post,-turn)
  }
}

// Shrubs and flowers people plant between the fence and the road, in front of
// about two lots in five. An estimate from photographs, not a survey.
export function* lotBeds(cell:Cell,random:(seed:number)=>()=>number):Generator<{x:number;z:number;bush:boolean}>{
  for(const {x,z,u,v,gate,wicket} of lots(cell)){
    if(Math.floor((x+u)/2/size)!==cell.i||Math.floor((z+v)/2/size)!==cell.j)continue
    const length=Math.hypot(u-x,v-z),rnd=random(Math.round(x*31+z*57))
    if(length<5||rnd()>.4)continue
    for(let s=1+rnd();s<length-1;s+=2.3+rnd()*2.6){
      if(gate&&wicket&&s>gate[0]*length-1&&s<wicket[1]*length+1)continue
      const out=.75+rnd()*.35,t=s/length
      yield {x:x+(u-x)*t+(v-z)/length*out,z:z+(v-z)*t-(u-x)/length*out,bush:rnd()<.55}
    }
  }
}

function run(batch:Batch,x:number,z:number,u:number,v:number,style:Style,gate:boolean,height:Elevation,lod:number){
  const length=Math.hypot(u-x,v-z),angle=-Math.atan2(v-z,u-x)
  const n=gate?1:Math.max(1,Math.round(length/style.bay)),h=style.height+(gate?.16:0)
  const gatePost=style.cap===undefined?0x8c8478:style.post
  const slats=!lod&&!gate?style.slats:undefined
  for(let i=0;i<n;i++){
    const at=(t:number)=>[x+(u-x)*t,z+(v-z)*t] as const
    const [ax,az]=at(i/n),[bx,bz]=at((i+1)/n),[cx,cz]=at((i+.5)/n)
    const low=Math.min(height(ax,az),height(bx,bz)),rise=Math.abs(height(ax,az)-height(bx,bz))
    if(slats){
      for(const t of [.28,.78])batch.block(cx,low+rise/2+h*t,cz,length/n,.07,.04,style.post,angle)
      for(let k=0;k<slats;k++){
        const [px,pz]=at((i+(k+.5)/slats)/n)
        batch.block(px,height(px,pz)+h*.5,pz,length/n/slats*.68,h,style.depth,style.tone,angle)
      }
    }else batch.block(cx,low+(h+rise)/2-.04,cz,length/n,h+rise+.08,gate?.07:style.depth,style.tone,angle)
    if(!lod){
      if(style.diamond!==undefined)for(const t of gate?[.27,.73]:[.5]){
        const [px,pz]=at((i+t)/n)
const y=height(px,pz)+h*.52,d=gate?.07:style.depth
        batch.lean(px,y,pz,.5,.5,d+.02,style.diamond,angle,Math.PI/4)
        batch.lean(px,y,pz,.38,.38,d+.035,style.tone,angle,Math.PI/4)
      }
      if(!gate&&style.base!==undefined)batch.block(cx,low+(.4+rise)/2-.04,cz,length/n,.48+rise,style.depth+.08,style.base,angle)
      if(!gate&&style.cap!==undefined)batch.block(cx,low+h+rise+.02,cz,length/n,.07,style.depth+.1,style.cap,angle)
    }
    if(lod&&!gate)continue
    const post=gate||style.cap!==undefined?.28:.09
    batch.block(ax,height(ax,az)+h/2+.03,az,post,h+.06,post,gate?gatePost:style.post,angle)
    if(gate){
      batch.block(bx,height(bx,bz)+h/2+.03,bz,post,h+.06,post,gatePost,angle)
      if(!lod)batch.block(cx,low+(h+rise)/2,cz,.03,h+rise,.1,style.post,angle)
    }
  }
}
