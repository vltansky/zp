import {stall,stallPlan} from './passageStalls.ts'
import {board} from './passagePanels.ts'
import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import type {MapDetail} from './mapDetail.ts'
import type {Batch} from './street.ts'
import type {Elevation,Point} from './types.ts'
import {profile,subways,invert,headroom,type Flight,type Subway} from './underpass.ts'
import {granite,tile,paving,light,strip} from './passageFinish.ts'

const unit=new T.BoxGeometry(),up=new T.Vector3(0,1,0)
const inox=0x959591,skirt=0x514c4a
function placement(batch:Batch,origin:Point,angle:number,y:number){
  const dx=Math.cos(angle),dz=Math.sin(angle),q=new T.Quaternion().setFromAxisAngle(up,-angle)
  const {block,rod}=detailFrame(batch,origin,angle,()=>y)
  function slab(m:T.Material,x:number,h:number,z:number,w:number,b:number,d:number,color:number){
    batch.stamp(unit,m,origin[0]+dx*x-dz*z,y+h,origin[1]+dz*x+dx*z,w,b,d,q,color)
  }
  return {block,rod,slab}
}

function steps(batch:Batch,f:Flight,height:Elevation,floor:number,lod:number,bore:number){
  const {slab,rod,block}=placement(batch,f.origin,f.angle,floor)
  const {span,tread,pitch,start,count,level}=profile(f,height,floor)
  const width=f.width,wall=width/2,grip=wall-.167
  // A continuous sill overlaps the terrain on both sides of the cut.
  const top=Math.max(...[-wall,0,wall].map(v=>height(...f.point(f.end,v))))-floor
  slab(granite,f.end-.134,top-.042,0,.519,.158,width+.05,0x958e81)
  for(let i=0;i<3;i++)block([f.end+.009-i*.059,top+.039,0],.019,.006,width-.13,0x605b56)
  const deck=height(...f.r.p[0])-floor+.84
  // Two short runs and a level rest. Use the midpoint of each tread so
  // the walker's smooth support plane differs by at most half a riser.
  for(const k of [0,1]){
    const from=start(k),to=from+span,y=k*count*pitch
    for(let j=0;j<count;j++){
      const x=from+tread*j,h=y+pitch*(j+.5)
      slab(granite,x+tread/2,h-.144,0,tread+.006,.288,width+.035,0x837f77)
      if(lod<2){
        block([x-.008,h-.018,0],.047,.036,width,0xada595)
        block([x-.006,h-.054,0],.021,.035,width,0x63605a)
        if(!lod)block([x+.046,h+.001,0],.019,.004,width-.03,0x63605a)
      }
    }
    const pad=k===0?1.18:f.end-f.high+.095
    slab(paving,to+pad/2,y+pitch*count-.085,0,pad+.015,.17,width+.025,0xa59a8b)
    for(const side of [-1,1]){
      const v=side*grip,top=y+.91
      rod([from,top,v],[to,top+count*pitch,v],.05,inox)
      rod([to,top+count*pitch,v],[to+pad,top+count*pitch,v],.05,inox)
      if(k===0)rod([from-.36,top,v],[from,top,v],.05,inox)
      if(lod<2)for(let i=0;i<=3;i++){
        const x=from+.08+i*(span-.16)/3,h=level(x)-floor+.91
        rod([x,h,v],[x,h-.117,v],.027,skirt)
        rod([x,h-.117,v],[x,h-.117,side*wall],.033,skirt)
      }
    }
  }
  // The retaining walls continue to street height, including behind
  // the parapet. Only the landing in the centre opens into the gallery.
  const cut=f.straight?0:f.low-.32
  for(const sign of [-1,1]){
    const length=f.end-cut
    slab(tile,cut+length/2,(deck-.24)/2,sign*(wall+.079),length,deck+.24,.16,0xa8a69f)
    slab(granite,f.end/2,deck-.352,sign*(wall+.19),f.end,.95,.18,0x754e41)
    slab(granite,f.end/2,deck+.028,sign*(wall+.126),f.end,.076,.34,0x90675a)
  }
  if(f.straight){
    const gap=(width-bore)/2
    for(const side of [-1,1]){
      slab(tile,.014,headroom/2,side*(width-gap)/2,.26,headroom+.12,gap+.132,0xbab5a9)
    }
    slab(paving,f.low/2,-.086,0,f.low+.1,.17,width+.025,0x9f9382)
    // A closed spandrel above the roadward end leaves a walkable opening below.
    slab(tile,.09,(deck+headroom)/2,0,.18,deck-headroom,width,0xc2bfb3)
    slab(granite,.09,deck-.35,0,.27,.94,width,0x805344)
  }
}

function gallery(batch:Batch,s:Subway,floor:number,lod:number){
  const {slab,block}=placement(batch,s.start,s.angle,floor)
  const L=s.length,w=s.width,h=headroom
  const a=s.straight?0:s.flights[0].width/2,b=L-(s.straight?0:s.flights[1].width/2)
  const sections=Math.round((b-a)/4.18),span=(b-a)/sections
  // Overlap the turned landings to close the small angle between OSM
  // centre lines. Keep the floor slightly lower than the landing finish.
  slab(paving,L/2,-.098,0,L+.35,.18,w+.36,0x988877)
  slab(tile,L/2,h+.112,0,L+.65,.224,w+.5,0xb4aea3)
  const shops=stallPlan(s.straight,sections),edge=.27
  for(const sign of [-1,1] as const){
    const v=sign*w/2
    // Plain wall between the shops, one lintel over everything.
    let from=a-.28
    const wall=(to:number)=>{
      const m=(from+to)/2,run=to-from
      slab(tile,m,1.3,v+sign*.105,run,2.6,.21,0xc5c2b5)
      slab(granite,m,.132,v,run,.265,.093,0x756359)
      block([m,.296,v],run,.044,.077,0x61514a)
      block([m,2.19,v],run,.082,.035,0x4e7070)
    }
    for(const shop of shops.filter(q=>q.side===sign).sort((p,q)=>p.j-q.j)){
      const x0=a+shop.j*span+edge,x1=x0+span-2*edge
      wall(x0)
      stall(batch,s,floor,slab,block,x0,x1,sign,shop.trade,lod)
      from=x1
    }
    wall(b+.28)
    slab(tile,(a+b)/2,(h+2.65)/2,v+sign*.105,b-a+.56,h-2.55,.21,0xc5c2b5)
    for(const y of [2.39,2.468])block([(a+b)/2,y,v-sign*.06],b-a+.23,.038,.056,0x979389)
    if(lod<2)for(let j=0;j<=sections;j++){
      const x=a+j*span
      block([x,h-.087,v-sign*.14],.21,.175,.32,0x928e81)
      block([x,2.428,v-sign*.096],.047,.19,.043,0x595851)
    }
  }
  // Ad frames and missing covers were reported on Stalevariv in 2015.
  // Layout and lettering are reconstructions. No dated mural is assumed.
  for(const side of [-1,1]){
    const v=side*w/2,angle=s.angle+(side>0?Math.PI:0)
    for(let j=0;j<sections;j++){
      if(shops.some(q=>q.side===side&&q.j===j))continue
      const x=a+(j+.5)*span
      const order=(j+(side>0?2:0))%5
      if(order===0&&s.straight){
        board(batch,s.point(x,v-side*.016),floor+1.14,angle,2.87,1.28,'tags')
      }else if(order===1||order===3){
        block([x,1.344,v-side*.058],2.21,1.23,.084,0x514d48)
        block([x,1.344,v-side*.106],2.16,1.19,.026,0xb8b5a9)
        board(batch,s.point(x,v-side*.128),floor+1.344,angle,2.09,1.115,
          order===1?'notices':j%2?'films':'sale')
      }
    }
  }
  for(let i=0;i<sections;i++){
    const u=a+(i+.5)*span
    block([a+i*span,h-.093,0],.203,.185,w,0x93918b)
    for(const v of [-.84,.84]){
      block([u,h-.049,v],1.48,.1,.24,0x535757)
      if(s.straight&&i%4===1&&v<0){
        for(const dv of [-.046,.046])slab(light,u,h-.124,v+dv,1.32,.039,.035,0xfff7dc)
      }else slab(light,u,h-.122,v,1.34,.055,.17,0xffffff)
      slab(strip,u,h-.012,v,1.72,.022,.46,0xd6d4c7)
    }
  }
}

export function entrance(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const s=subways.find(s=>s.flights.some(f=>f.r.id===r.id))!
  const floor=invert(s,height)
  for(const f of s.flights)if(f.r.id===r.id)steps(batch,f,height,floor,lod,s.width)
  // The gallery belongs to exactly one streamed entrance. Its other end
  // stays inside the neighbouring page's near range throughout the walk.
  if(s.flights[0].r.id===r.id)gallery(batch,s,floor,lod)
  if(s.straight)return
  const {depth}=r.portal!,h=headroom,d=depth-.56
  const {slab,block}=placement(batch,r.p[0],r.angle!,floor)
  const road=r.id===s.flights[0].r.id?-1:1
  slab(paving,0,-.082,0,5.72,.164,d+.04,0x9f9382)
  slab(tile,0,h+.104,0,6.84,.208,d+.5,0xb4aea3)
  slab(tile,0,h/2,-road*(d/2+.09),5.38,h+.18,.18,0xb3afa1)
  block([0,1.83,-road*d/2],1.76,.6,.18,0x423d38)
  const [x,z]=r.p[0],v=-road*(d/2-.106)
  board(batch,[x-v*Math.sin(r.angle!),z+v*Math.cos(r.angle!)],floor+1.83,r.angle!+(road<0?Math.PI:0),1.7,.54,'exit')
  for(const side of [-1,1])slab(light,side*1.49,h-.057,0,.127,.08,d*.63,0xfff9df)
  for(const dir of [-1,1])slab(tile,dir*2.4,h/2,road*(d/2+.09),.49,h+.2,.21,0xb3afa1)
}
