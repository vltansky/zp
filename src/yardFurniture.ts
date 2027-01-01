import {laneBorder} from './laneGarden.ts'
import {yardEquipment} from './yardEquipment.ts'
import {entranceBench} from './benchPlan.ts'
import {entranceSeats} from './entranceSeats.ts'
import {yardLife} from './yardLife.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {detailFrame} from './detailPlay.ts'
import {drawBench} from './benches.ts'
import {annualPatch} from './flowerbeds.ts'
import {ironwork} from './ironwork.ts'
import {streetFittings} from './streetFittings.ts'
import {size,type World,type Cell} from './geography.ts'
import {pravdyWindowBench} from './places/scenery/pravdyYards.ts'
import {HOME} from './profiles.ts'
import type {Batch,Blocker} from './street.ts'

const block=new RoundedBoxGeometry(1,.98,1,1,.057)
const paver=new T.BoxGeometry()
const up=new T.Vector3(0,1,0)
export function streetFurniture(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number,concrete:T.Material,
  roadway:(x:number,z:number,margin:number)=>boolean){
  laneBorder(w,c,batch,blocks,lod)
  yardEquipment(w,c,batch,blocks,lod)
  yardLife(w,c,batch,blocks,lod)
  const {p,angle}=pravdyWindowBench
  if(lod<2&&c.i===Math.floor(p[0]/size)&&c.j===Math.floor(p[1]/size)&&c.walls.some(b=>b.id===HOME))
    drawBench(batch,w,lod,blocks,p,angle,roadway,entranceBench,HOME)
  if(lod<2)for(const seat of entranceSeats(w,c)){
    drawBench(batch,w,lod,blocks,seat.p,seat.angle,roadway,entranceBench,seat.seed)
  }
  for(const f of streetFittings(w,c)){
    const {kind,x,z,angle,seed}=f
    if(kind==='grate'||kind==='lid'){
      if(lod<2)ironwork(batch,w,f)
      continue
    }
    const frame=detailFrame(batch,[x,z],angle,w.height)
    if(kind==='block'){
      const rot=new T.Quaternion().setFromAxisAngle(up,-angle)
      for(const [y,length,h,d] of [[.076,2.1,.21,.68],[.335,2.03,.39,.39]]){
        batch.stamp(block,concrete,x,w.height(x,z)+y,z,length,h,d,rot,new T.Color(.88,.94,1.14))
      }
      // Overlap the circles at every LOD, leaving the two ends walkable.
      for(let i=-3;i<=3;i++)blocks.push([x+i*.27*Math.cos(angle),z+i*.27*Math.sin(angle),.32])
      if(lod===0){
        frame.shadow(0,0,3.4,1.35)
        for(const s of [-1,1]){
          for(const t of [-1,1])frame.block([s*.62+t*.062,.544,0],.018,.088,.018,0x594434)
          frame.block([s*.62,.588,0],.14,.017,.018,0x73513d)
        }
      }
      continue
    }
    drawBench(batch,w,lod,blocks,[x,z],-angle,roadway,{seats:4,backrest:true,armrest:seed%2===0},seed)
    if(lod===2)continue
    // The paving and low garden return stay behind the walking corridor.
    const rotation=new T.Quaternion().setFromAxisAngle(up,-angle)
    const dx=Math.cos(angle),dz=Math.sin(angle)
    for(let i=-2;i<=2;i++){
      const u=i*.49
      for(const v of [-.22,.27,.76]){
        const a=x+u*dx-v*dz,b=z+u*dz+v*dx
        const tone=(seed+i)%3?.78:.94
        const m=batch.stamp(paver,concrete,a,w.height(a,b)-.05,b,.48,.15,.48,rotation,new T.Color(tone,tone*1.11,tone*1.37))
        m.elements[1]=frame.ground(u+.24,v)-frame.ground(u-.24,v)
        m.elements[9]=frame.ground(u,v+.24)-frame.ground(u,v-.24)
      }
      frame.block([u,frame.ground(u,-.52)+.025,-.52],.48,.12,.11,0x888378)
    }
    // Keep the planted strip within the existing bench apron. Short pieces
    // follow the grade independently, including on sloping courtyard walks.
    const garden=f.yardWalk!==undefined&&seed%5<3
    if(garden){
      for(let i=-2;i<=2;i++){
        const u=i*.44
        frame.block([u,frame.ground(u,-.9)-.035,-.9],.445,.12,.61,0x534131)
        if(!lod){
          const tint=(seed+i)%3?0x9c654a:0xb37c58
          for(const d of [-.11,.11]){
            const t=u+d
            frame.block([t,frame.ground(t,-1.22)+.018,-1.22],.211,.135,.105,tint)
          }
        }
      }
      if(!lod)for(const u of [-1.08,1.08])for(const v of [-.72,-.94,-1.16])
        frame.block([u,frame.ground(u,v)+.018,v],.105,.135,.211,0xa77153)
    }
    if(seed%5<3){
      for(const u of [-.82,-.33,.23,.76]){
        const a=x+u*dx+dz*.96,b=z+u*dz-dx*.96
        if(!w.wall(a,b,.33)&&!w.wet(a,b))annualPatch(batch,a,w.height(a,b),b,angle+u,garden?.64+.19*Math.abs(u):.83,seed%2?0xffb036:0xe86b55,!lod)
      }
    }
    if(seed%5<2){
      const color=seed%2?0x38675e:0x485c62
      for(const u of [-1.17,0,1.17])frame.block([u,frame.ground(u,-.58)+.23,-.58],.044,.5,.044,color)
      if(garden&&!lod)for(let i=-3;i<=3;i++){
        const u=i*.33
        for(const side of [-1,1])frame.rod([u,frame.ground(u,-.58)+.45,-.58],
          [u+side*.15,frame.ground(u+side*.15,-.58)+.15,-.58],.018,color)
      }
      for(const h of [.15,.46])frame.rod([-1.17,frame.ground(-1.17,-.58)+h,-.58],[1.17,frame.ground(1.17,-.58)+h,-.58],.033,color)
    }
  }
}
