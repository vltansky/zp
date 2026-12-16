import {Euler,type Matrix4} from 'three'
import type {World} from './geography.ts'
import type {Motorist} from './traffic.ts'

const angles=new Euler()
// Both the cabin and people on its steps need the same axle heights.
// Sampling the ground under each passenger leaves them floating on slopes.
export function vehiclePose(out:Matrix4,w:World,{x,z,u,v}:Motorist){
  const pitch=Math.atan2(w.ground(x+u*1.4,z+v*1.4)-w.ground(x-u*1.4,z-v*1.4),2.8)
  const roll=Math.atan2(w.ground(x+v*.85,z-u*.85)-w.ground(x-v*.85,z+u*.85),1.7)
  return out.makeRotationFromEuler(angles.set(roll,-Math.atan2(v,u),pitch,'YZX')).setPosition(x,w.ground(x,z)+.012,z)
}
