import * as T from 'three'
import type {Site} from './landmarks.ts'

const olive=0x4b533e,edge=0x30372a,track=0x242325
const rock=new T.DodecahedronGeometry(.54)
const drum=new T.CylinderGeometry(.5,.5,1,14)
const wheel=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
const dome=new T.SphereGeometry(.5,15,9)

// The plinth runs along local X. Its long axis, both tracks and the
// collision capsule rotate together when the site frame is applied.
export function universityMemorial(s:Site){
  s.put(0,-.05,0,7.38,.48,4.05,0x908682)
  s.put(0,1.5,0,6.92,2.71,3.72,0x928b86)
  for(const side of [-1,1]){
    for(let j=0;j<3;j++){
      for(let i=0;i<5;i++){
        s.put(i*1.35-2.7,.68+.84*j,side*1.81,1.72,1.31,.53,0xa9a29c,rock,undefined,i*.07)
      }
      for(const k of [-1,1])s.put(side*3.37,.68+.84*j,k*1.29,.77,1.32,1.49,0xb0a79f,rock)
    }
    s.put(side*3.49,1.63,0,.1,1.51,1.22,0xcfc8ba)
    for(let i=0;i<6;i++)s.put(side*3.55,1.98-.124*i,0,.022,.029,.78-(i%3)*.09,0x847251)
  }
  s.put(0,2.84,0,6.86,.23,3.74,0xa39c92)
  s.put(.06,3.72,0,5.46,.89,2.38,olive)
  s.put(0,4.19,0,5.04,.23,2.81,edge)
  for(const side of [-1,1]){
    const z=side*1.31
    for(const y of [3.03,4.03])s.put(0,y,z,5.62,.14,.57,track)
    for(const sign of [-1,1]){
      s.put(sign*2.79,3.53,z,.16,1,.57,track)
      for(let i=0;i<8;i++)s.put(sign*2.87,3.11+i*.12,z,.06,.049,.59,0x464342)
    }
    for(let i=0;i<5;i++){
      const x=i*1.1-2.2
      s.put(x,3.53,z,.97,.51,.97,track,drum,undefined,0,wheel)
      s.put(x,3.53,z+side*.27,.78,.06,.78,olive,drum,undefined,0,wheel)
      s.put(x,3.53,z+side*.32,.29,.07,.29,edge,drum,undefined,0,wheel)
    }
    s.put(.02,4.15,z,5.98,.1,.74,olive)
  }
  s.put(-.51,4.39,0,2.25,.41,1.99,olive)
  s.put(-.51,4.65,0,2.59,1.28,2.21,olive,dome)
  s.put(-.21,5.25,.32,.76,.18,.76,edge,drum)
  s.put(-1.64,4.75,0,.64,.61,.65,edge,dome)
  s.bar(-1.7,4.75,0,-5.35,5.38,0,.162,olive)
  s.bar(-1.7,4.75,0,-2.19,4.835,0,.29,edge)
}
