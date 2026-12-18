import * as T from 'three'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {labourBeds} from './monumentPlan.ts'

const leaf=new T.SphereGeometry(.5,10,7)
const bloom=new T.IcosahedronGeometry(.5,0)
const bed=new T.CylinderGeometry(.5,.5,1,32)
const pot=new T.CylinderGeometry(.5,.33,1,10)
const tau=Math.PI*2

export function labourGarden(w:World,s:Site,group:T.Group,plant:T.Material){
  function soil(index:number,width:number,depth:number){
    const {p:[x,z],yaw}=labourBeds[index]
    s.at(x,w.ground(x,z),z,yaw)
    s.put(0,-.03,0,width,.17,depth,0x52382c,bed)
  }
  function clip(x:number,y:number,z:number,a:number,b:number,c:number,tint=0x88ad55){
    s.put(x,y,z,a,b,c,tint,leaf,plant)
  }
  soil(0,8,3.2)
  for(let i=0;i<18;i++){
    const a=i*tau/18
    s.put(3.95*Math.cos(a),.21,1.58*Math.sin(a),.033,.42,.033,0x6590ad)
  }
  function elephant(cx:number,k:number){
    const part=(x:number,y:number,z:number,a:number,b:number,c:number,tint?:number)=>
      clip(cx+x*k,y*k,z*k,a*k,b*k,c*k,tint)
    part(0,1.3,0,2.27,1.55,1.33)
    for(const side of [-1,1]){
      for(const x of [-.62,.58])part(x,.62,.36*side,.48,1.47,.48,0x719449)
      part(.81,1.53,side*.57,.76,1.05,.31,0x739d47)
    }
    part(1.03,1.59,0,1.02,1.13,1.01)
    for(let i=0;i<=9;i++){
      const u=i/9,d=.42-.21*u
      part(1.36+.31*u+.14*u*u,1.53-1.98*u+.94*u**4,0,d,d+.14,d)
    }
    part(-1.07,1.1,0,.14,.88,.13)
  }
  elephant(1.06,1.12)
  elephant(-1.12,.63)
  elephant(-2.62,.48)

  soil(1,4,2.45)
  for(const side of [-1,1]){
    clip(.92*side,.4,0,1.32,.67,.79,0x749552)
    for(const z of [-.25,.25])clip(1.12*side,.59,z,.98,.48,.29)
    for(let i=0;i<=12;i++){
      const t=i/12
      clip(side*(.53-.27*t+.17*Math.sin(t*4.4)),.52+t*.92,0,.18,.25,.18)
    }
    clip(.16*side,1.45,0,.3,.23,.21)
  }

  soil(2,3.5,3.5)
  const green=0x355c42
  s.bar(0,0,0,0,2.74,0,.1,green)
  for(let i=0;i<6;i++){
    const angle=tau*i/6,dx=Math.cos(angle),dz=Math.sin(angle)
    const height=i%2?2.12:2.72
    const y=(u:number)=>height-1.48*(1-u)**2
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6
      s.bar(a*dx,y(a),a*dz,b*dx,y(b),b*dz,.05,green)
    }
    s.put(dx,height,dz,.54,.31,.54,green,pot)
    clip(dx,height+.2,dz,.91,.52,.91)
    for(let j=0;j<23;j++){
      const a=j*2.4,r=.43*Math.sqrt(j/23)
      s.put(dx+r*Math.cos(a),height+.46-2.8*r*r,dz+r*Math.sin(a),
        .16,.16,.16,j%5?0xcf1940:0xff918f,bloom)
    }
  }
  for(let i=0;i<60;i++){
    const a=i*tau/60
    s.put(1.47*Math.cos(a),.14,1.47*Math.sin(a),.22,.23,.22,i%6<3?0xf3bf26:0xad1c23,bloom)
  }
  s.finish(group)
}
