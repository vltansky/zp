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

// Front and rear contacts follow each model's actual hub positions in
// the garage. The collision envelope stays common to all passenger cars.
export const tracks=[[1.446,.966,.716],[1.285,1.28,.63],[1.17,1.15,.69],[1.25,1.12,.716],
  [1.409,.999,.70],[1.436,1.037,.66],[1.335,1.155,.72],[1.1625,.9975,.614]] as const

export function trafficCarPose(out:Matrix4,w:World,{x,z,u,v}:Pick<Motorist,'x'|'z'|'u'|'v'>,model:number){
  const [front,rear,half]=tracks[model],base=front+rear
  const y=w.ground(x,z)
  const fl=w.ground(x+u*front+v*half,z+v*front-u*half,y)
  const fr=w.ground(x+u*front-v*half,z+v*front+u*half,y)
  const rl=w.ground(x-u*rear+v*half,z-v*rear-u*half,y)
  const rr=w.ground(x-u*rear-v*half,z-v*rear+u*half,y)
  // A rigid chassis spans the two axles. On a crest the centre of the
  // road is above that chord, and the origin is rarely midway between hubs.
  const nose=(fl+fr)/2,tail=(rl+rr)/2
  const pitch=Math.atan2(nose-tail,base)
  const roll=Math.atan2((fl-fr+rl-rr)*Math.cos(pitch),4*half)
  const height=(nose*rear+tail*front)/base
  return out.makeRotationFromEuler(angles.set(roll,-Math.atan2(v,u),pitch,'YZX')).setPosition(x,height+.012,z)
}
