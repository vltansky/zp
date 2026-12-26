import * as T from 'three'
import {archBase} from './courtyardArchPlan.ts'
import type {RowArch} from './passageRows.ts'
import type {Site} from './landmarks.ts'
import type {Elevation} from './types.ts'
import {gateLeafRadius,gatePostRadius,sichGateSites} from './sichGatePlan.ts'

type Timber={log:T.Material;tiles:T.Material}

// Give each face its own grain direction. Narrow the UV span uphill
// with the roof so shingles near the cap stay the size of the eaves.
function hippedRoof(){
  const pos:number[]=[],uv:number[]=[]
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,c=Math.cos(a),s=Math.sin(a)
    const vertex=(sign:number,v:number,lip:number)=>{
      const radius=.5-.46*v+lip
      pos.push((sign*c+s)*radius,v,(c-sign*s)*radius)
      uv.push((1+sign*radius*2)/12,v)
    }
    for(let row=0;row<16;row++){
      const lo=row/16,hi=(row+1)/16
      vertex(-1,lo,.005);vertex(1,lo,.005);vertex(1,hi,0)
      vertex(-1,lo,.005);vertex(1,hi,0);vertex(-1,hi,0)
      if(row){
        vertex(-1,lo,0);vertex(1,lo,0);vertex(1,lo,.005)
        vertex(-1,lo,0);vertex(1,lo,.005);vertex(-1,lo,.005)
      }
    }
  }
  const roof=new T.BufferGeometry()
  roof.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  roof.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  roof.computeVertexNormals()
  return roof
}
export const towerRoof=hippedRoof()

export function watchRoof(s:Site,x:number,y:number,w:number,l:number,h:number,tiles:T.Material){
  s.put(x,y,0,w,h,l,0xbcb9b2,towerRoof,tiles)
  s.put(x,y+h,0,w*.092,.11,l*.092,0x534638)
  s.put(x,y-.048,0,w*1.015,.12,l*1.015,0x524436)
  for(const i of [-1,1])for(const j of [-1,1]){
    s.bar(x+i*w*.5,y,j*l*.5,x+i*w*.04,y+h,j*l*.04,.105,0x776e61)
  }
}
const roof=new T.CylinderGeometry(.13,.76,1,4,1,false,Math.PI/4)
const logs=new T.CylinderGeometry(.5,.5,1,9).rotateZ(Math.PI/2)
// The shared log map runs along U. Turn it to follow the beam
// instead of wrapping the wood grain around the cut ends.
const uv=logs.attributes.uv
for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*.36,uv.getX(i))
const post=0x554b41
export function timberGate(s:Site,a:RowArch,bell:boolean,grade:Elevation,{log,tiles}:Timber){
  const y=archBase(a,grade),r=a.half,l=a.length,w=bell?8.89:7.16
  const shift=bell?-1.85:1.37
  s.at(a.x+a.v*l/2,y,a.z-a.u*l/2,-Math.atan2(a.v,a.u))
  const left=shift-w/2,right=shift+w/2
  for(let i=-4;i<32;i++){
    const h=i*.265+.13,wood=[0xb3aaa0,0xb7aa9b,0xc3b7ac,0xa59a8c,0xb7aaa0][(i+4)%5]
    for(const [lo,hi] of h<a.clearance?[[left,-r],[r,right]]:[[left,right]]){
      s.put((lo+hi)/2,h,0,hi-lo,.267,l,wood,undefined,log)
      for(const sign of [-1,1]){
        s.put((lo+hi)/2,h,l*.5*sign,hi-lo+.16,.28,.28,wood,logs,log)
        if(i<9&&!bell){
          const n=Math.ceil((hi-lo)/.5)
          for(let k=0;k<n;k++)s.put(lo+(k+.5)*(hi-lo)/n,h,l*.5*sign,
            (hi-lo)/n-.013,.248,.43,[0x938879,0x7a756c,0x948f81,0x877e72][(i*7+k*3+28)%4])
        }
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
  for(const side of [-1,1]){
    const x=shift+side*w*.45
    s.put(x,8.72,0,.17,.18,l*.93,post)
    s.put(shift,8.72,side*l*.45,w*.93,.18,.17,post)
    for(const k of [-1,1]){
      s.bar(x,8.99,k*l*.45,x-side*.71,9.62,k*l*.45,.15,post)
      s.bar(x,8.99,k*l*.45,x,9.62,k*(l*.45-.71),.15,post)
    }
  }
  watchRoof(s,shift,9.655,w+1.33,l+1.33,3.33,tiles)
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
  const boards=[0x766c60,0x7c7266,0x6e655a,0x857b6e]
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
