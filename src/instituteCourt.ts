import {courtPoint,instituteId,instituteRail} from './institutePlan.ts'
import type {World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Seat} from './types.ts'

// Fitted to the institute's photo of the court (#195). Three benches stand on
// the lawn edge of the cross walk and look over it at the portico and the wing.
// The fourth has its own bay beside the main walk and faces that walk. Yaw is
// that of drawBench, front (sin, cos): the plan angle read as a yaw had left
// every seat askew.
const [ox,oz]=courtPoint(0,0),facing=(u:number,d:number)=>{
  const [x,z]=courtPoint(u,d)
  return Math.atan2(x-ox,z-oz)
}
const toHouse=facing(0,-1),toWalk=facing(1,0)
export const instituteSeats:[number,number,number,Seat][]=[
  [...courtPoint(-6.6,8.42),toHouse,{forged:true,bin:true,binEnd:-1}],
  [...courtPoint(-16.2,8.42),toHouse,{forged:true,bin:true,binEnd:-1}],
  [...courtPoint(-25.4,8.42),toHouse,{forged:true,bin:true,binEnd:-1}],
  [...courtPoint(-4.72,18.9),toWalk,{forged:true,bin:true,binEnd:1}],
]

export function instituteEdge(batch:Batch,world:World,near:boolean){
  const door=world.approaches.find(r=>r.buildingId===instituteId)
  if(!door)return
  const curbs=(u:number,d:number,du:number,dd:number)=>{
    const n=Math.ceil(Math.hypot(du,dd)/1.14)
    const edge=(k:number):[number,number,number]=>{
      const [x,z]=courtPoint(u+du*k/n,d+dd*k/n)
      return [x,world.height(x,z)+.012,z]
    }
    // Keep a horizontal top. Pointing a square rod down the walk leaves
    // a tilt about its long axis, exposing a sharp ridge at eye level.
    for(let j=0;j<n;j++){
      const [x,h,z]=edge(j+.004),[x2,h2,z2]=edge(j+.996)
      batch.block((x+x2)/2,(h+h2)/2-.024,(z+z2)/2,Math.hypot(x2-x,z2-z),.129,.096,
        j%4?0xaba293:0xa69989,Math.atan2(z-z2,x2-x))
    }
  }
  // The lawn on the photographed side, with the notch of the bench bay.
  curbs(-27.55,8.9,24.35,0)
  curbs(-3.2,8.9,0,8.6)
  curbs(-5.2,17.5,2,0)
  curbs(-5.2,17.5,0,2.55)
  curbs(-27.55,8.9,0,11.15)
  curbs(-27.55,20.05,22.35,0)
  // The strip by the wing railing, and the lawn right of the main walk.
  curbs(-26.08,4.9,17.48,0)
  curbs(3.2,8.9,5.4,0)
  curbs(8.6,3.9,0,5)
  curbs(3.2,8.9,0,11.15)
  const {start,end,depth}=instituteRail
  const anchor=(u:number,h:number,d=depth):[number,number,number]=>{
    const x=door.x+u*door.u-d*door.v,z=door.z+u*door.v+d*door.u
    return [x,world.height(x,z)+h,z]
  }
  const iron=0x40433f,angle=Math.atan2(-door.v,door.u)
  const count=Math.ceil((end-start)/1.7),span=(end-start)/count
  for(let i=0;i<=count;i++){
    const l=start+i*span,r=l+span
    batch.block(...anchor(l,.465),.048,1.04,.048,iron,angle)
    if(near)batch.block(...anchor(l,.996),.081,.043,.081,0x595852,angle)
    if(i===count)break
    for(const h of [.133,.91])batch.rod(...anchor(l,h),...anchor(r,h),.036,iron)
    for(let j=0;j<6;j++){
      const at=l+(j+.5)*span/6
      batch.rod(...anchor(at,.133),...anchor(at,.74),.022,iron)
      if(near)for(const sign of [-1,1]){
        batch.rod(...anchor(at,.74),...anchor(at+sign*span/12,.91),.021,iron)
      }
    }
    if(!near)batch.rod(...anchor(l,.74),...anchor(r,.74),.025,iron)
  }
}
