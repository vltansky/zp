import * as T from 'three'
import {bloom} from '../../../../flowerbeds.ts'
import type {Site} from '../../../../landmarks.ts'

const clump=new T.SphereGeometry(.5,7,5),petals=new T.PlaneGeometry()

export const rose=[0xc62a44,0xe8a2b4,0xd8485e],aster=[0x8c5bb0,0xe9e4f0,0xb37acb],petunia=[0xe7e2ea,0xc23a7a,0x7b3fa0]

/** A kerbed flower strip along local z, centred on the local origin. y gives the ground at each z. */
export function flowerStrip(s:Site,length:number,width:number,y:(z:number)=>number,tints:readonly number[]){
  const n=Math.max(1,Math.round(length/.62)),step=length/n,tilt=Math.atan2(y(-length/2)-y(length/2),length)
  const lie=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),tilt)
  for(const side of [-1,1]){
    s.put(side*(width/2+.06),y(0)+.02,0,.12,.3,length+.24,0xd4d0c6,undefined,undefined,0,lie)
    s.put(0,y(side*length/2)+.02,side*(length/2+.06),width,.3,.12,0xd4d0c6)
  }
  s.put(0,y(0)+.01,0,width,.2,length,0x4a3b2c,undefined,undefined,0,lie)
  for(let k=0;k<n;k++){
    const z=(k+.5)*step-length/2,g=y(z)
    s.put(0,g+.16,z,width*.92,.36,step*1.15,k%2?0x5d7a34:0x4f6a30,clump)
    for(const u of [-.25,.25])s.put(u*width,g+.33,z+u*.4,.8,.42,1,tints[(k+(u>0?1:0))%tints.length],petals,bloom,k*1.3+u)
  }
}
