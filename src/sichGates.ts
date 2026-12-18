import * as T from 'three'
import {archBase} from './courtyardArchPlan.ts'
import type {RowArch} from './passageRows.ts'
import type {Site} from './landmarks.ts'
import type {Elevation} from './types.ts'
import {gateLeafRadius,gatePostRadius,sichGateSites} from './sichGatePlan.ts'

const roof=new T.CylinderGeometry(.13,.76,1,4,1,false,Math.PI/4)
const logs=new T.CylinderGeometry(.5,.5,1,9).rotateZ(Math.PI/2)
const post=0x594439
export function timberGate(s:Site,a:RowArch,bell:boolean,grade:Elevation){
  const y=archBase(a,grade),r=a.half,l=a.length,w=bell?8.89:7.16
  const shift=bell?-1.85:1.37
  s.at(a.x+a.v*l/2,y,a.z-a.u*l/2,-Math.atan2(a.v,a.u))
  const left=shift-w/2,right=shift+w/2
  for(let i=-4;i<32;i++){
    const h=i*.265+.13,wood=[0x735f50,0x68584c,0x796554,0x625446][(i+4)%4]
    for(const [lo,hi] of h<a.clearance?[[left,-r],[r,right]]:[[left,right]]){
      s.put((lo+hi)/2,h,0,hi-lo,.263,l,wood)
      for(const sign of [-1,1]){
        s.put((lo+hi)/2,h,l*.5*sign,hi-lo+.16,.28,.28,wood,logs)
        if(i<9)s.put((lo+hi)/2,h,l*.5*sign,hi-lo,.25,.39,0x928678)
      }
    }
    if(i%2===0)for(const x of [left+.16,right-.16])s.put(x,h,0,l+.64,.27,.27,post,logs,undefined,Math.PI/2)
  }
  for(const sign of [-1,1]){
    const z=sign*(l/2+.24)
    s.put(0,a.clearance+.1,z,2*r+.67,.32,.43,post)
    for(const side of [-1,1])s.put(side*(r+.107),a.clearance/2-.46,z,.22,a.clearance+.92,.27,post)
    for(let i=-2;i<=2;i++){
      s.put(shift+i*1.22,6.02,z,.31,.65,.075,0x282220)
      s.put(shift+i*1.22,6.38,z,.48,.11,.18,post)
    }
    for(let i=-4;i<=4;i++)s.put(shift+i*w/10,7.49,z,.22,.31,.79,post)
  }
  for(const q of [-1,1])for(const k of [-1,-.5,0,.5,1]){
    s.put(shift+k*w*.45,9.06,q*l*.45,.21,1.74,.21,post)
    if(Math.abs(k)<1)s.put(shift+q*w*.45,9.06,k*l*.45,.21,1.74,.21,post)
  }
  s.put(shift,8.45,0,w+.32,.21,l+.32,post)
  s.put(shift,11.32,0,w+1,3.33,l+1,0x56463c,roof)
  if(bell){
    s.put(shift,13.05,0,1.15,1.04,1.15,post)
    s.put(shift,13.94,0,1.74,1.07,1.74,0x393635,roof)
    s.put(shift,14.98,0,.082,1.64,.08,0x3c3029)
    s.put(shift,15.24,0,.91,.08,.08,0x3c3029)
  }
}

export function palisadeGate(s:Site,gate:ReturnType<typeof sichGateSites>[number],grade:Elevation){
  const height=3.05
  for(const [x,z] of gate.posts){
    s.at(x,grade(x,z),z)
    const width=2*gatePostRadius
    s.put(0,height/2-.12,0,width,height+.24,width,0x625343)
    s.put(0,height,0,width+.035,.15,width+.035,0x544639)
  }
  const boards=[0x8a755b,0x8e7a61,0x807054,0x9a8368]
  for(const [[x,z],[a,b]] of gate.leaves){
    const span=Math.hypot(a-x,b-z),angle=-Math.atan2(b-z,a-x)
    const mx=(x+a)/2,mz=(z+b)/2
    const y=Math.max(grade(x,z),grade(mx,mz),grade(a,b))
    s.at(mx,y,mz,angle)
    const count=Math.ceil(span/.19),step=span/count
    for(let i=0;i<count;i++){
      const u=(i+.5)*step-span/2
      s.put(u,1.39,0,step-.009,2.62,gateLeafRadius*2,boards[i%boards.length])
    }
    for(const h of [.53,2.15])s.put(0,h,0,span,.13,.24,post)
    s.bar(-span/2,.59,.115,span/2,2.09,.115,.11,post)
  }
}
