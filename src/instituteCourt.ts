import {courtPoint,instituteId,instituteRail} from './institutePlan.ts'
import type {World} from './geography.ts'
import type {Batch} from './street.ts'
import type {Seat} from './types.ts'

// The institute photo shows seats off the brick walk, with the foreground
// bench side-on and the other two backs toward the camera. Distances are fitted.
export const instituteSeats:[number,number,number,Seat][]=[
  [...courtPoint(6.4,10.7),-.62,{forged:true}],
  [...courtPoint(-12.65,15.95),-2.88,{forged:true,bin:true}],
  [...courtPoint(-10.28,4.02),-.62,{forged:true,bin:true}],
  [...courtPoint(-20,4.1),-.62,{forged:true,bin:true}],
  [...courtPoint(-29,-2.9),-.62,{forged:true}]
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
  curbs(-3.3,6.48,0,18.22)
  curbs(3.3,3.77,0,20.93)
  curbs(-10.05,6.48,0,12.27)
  curbs(-11.95,6.48,0,7.58)
  curbs(-11.95,17.38,0,1.37)
  curbs(-10.05,6.48,6.75,0)
  curbs(-11.95,6.48,-16.9,0)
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
