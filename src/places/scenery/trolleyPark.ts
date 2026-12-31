import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import type {Site} from '../../landmarks.ts'
import type {World} from '../../geography.ts'
import {axles,parked,vehiclePoint} from './trolleyParkPlan.ts'

const wheel=new T.CylinderGeometry(.5,.5,1,16),shell=new RoundedBoxGeometry(1,1,1,1,.025)
const axle=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,0))
const white=0xe8e6dd,frame=0x222731,glass=0x273c4b,steel=0x80878a

// White low-floor trolleybuses in the October 2015 presentation. Blank
// destination boards, closed doors and both poles lowered onto the roof.
function trolley(s:Site){
  s.put(0,.74,0,11.94,1.01,2.49,white,shell)
  s.put(0,1.92,0,11.92,1.45,2.47,frame,shell)
  s.put(0,2.72,0,11.92,.23,2.48,white,shell)
  s.put(0,2.86,0,11.53,.1,2.36,white)
  s.put(1.62,3.06,0,2.85,.31,1.76,white)
  s.put(-1.72,3.03,0,1.84,.28,1.4,steel)
  s.put(-.35,3.07,0,.56,.35,1.14,steel)
  for(const side of [-1,1]){
    s.put(0,.29,side*1.241,11.62,.105,.023,steel)
    s.put(0,1.15,side*1.244,11.61,.047,.024,frame)
    for(const x of [-5.65,-1.6,1.79,5.63])s.put(x,.46,side*1.27,.19,.073,.038,0xe78623)
    for(let j=0;j<9;j++){
      const x=-5.16+j*1.29
      s.put(x,1.91,side*1.241,1.21,1.26,.034,glass)
      s.put(x,2.44,side*1.26,1.19,.22,.023,0x425563)
      s.put(x,2.31,side*1.26,1.24,.042,.034,frame)
    }
    for(const x of axles){
      s.put(x,.5,side*1.16,1.01,.25,1.01,0x1e2024,wheel,undefined,0,axle)
      s.put(x,.5,side*1.18,.57,.24,.57,steel,wheel,undefined,0,axle)
      s.put(x,.5,side*1.195,.31,.23,.31,frame,wheel,undefined,0,axle)
    }
    s.put(5.98,.69,side*.95,.06,.25,.47,frame,shell)
    for(const offset of [-.11,.11])s.put(6.02,.69,side*.95+offset,.042,.14,.14,0xf1eacf)
    s.put(-5.99,.79,side*1.09,.062,.61,.19,frame)
    for(let i=0;i<3;i++)s.put(-6.03,.61+.19*i,side*1.09,.038,.15,.14,i===2?0xdc7a23:0xa4221e)
    s.bar(5.62,2.47,side*1.21,5.9,2.48,side*1.48,.052,frame)
    s.put(5.92,2.26,side*1.48,.14,.43,.15,frame)
    s.bar(-.35,3.27,side*.37,-5.85,3.02,side*.37,.068,frame)
    s.put(-5.72,2.99,side*.37,.14,.19,.14,steel)
  }
  for(const x of [-4.72,.08,4.82])for(const dx of [-.32,.32]){
    s.put(x+dx,1.39,1.254,.64,2.16,.062,frame)
    s.put(x+dx,1.39,1.293,.52,1.96,.033,glass)
    s.put(x+dx,1.17,1.315,.54,.048,.022,frame)
  }
  for(const sign of [-1,1]){
    s.put(5.979*sign,.38,0,.12,.13,2.31,steel,shell)
    s.put(6.04*sign,.49,0,.043,.135,.55,0xbfb9ab)
  }
  s.put(5.99,1.77,0,.04,1.36,2.29,glass,shell)
  s.put(6.015,2.31,0,.02,.23,2.21,0x374955)
  s.put(6.02,1.77,0,.042,1.35,.043,frame)
  s.put(6,2.58,0,.047,.32,2.27,frame)
  s.put(-5.99,1.88,0,.041,1.24,2.18,glass,shell)
  s.put(-5.99,2.62,0,.045,.33,1.16,frame,shell)
  for(let j=0;j<4;j++)s.put(-6,.91+.065*j,.29,.049,.034,.91,steel)
  for(const side of [-1,1])s.bar(6.03,1.13,side*.06,6.03,1.61,side*.77,.038,frame)
  // Ladder on the back, visible alongside the retracted collector poles.
  for(const z of [-.57,-.13])s.bar(-6.06,.4,z,-6.06,2.99,z,.04,steel)
  for(let k=0;k<8;k++)s.bar(-6.06,.53+.32*k,-.57,-6.06,.53+.32*k,-.13,.036,steel)
}

export function trolleyPark(w:World,s:Site){
  s.range=320
  for(const bus of parked){
    const [a,b]=axles.map(u=>w.ground(...vehiclePoint(bus,u)))
    const slope=(b-a)/(axles[1]-axles[0])
    s.at(bus.x,a-axles[0]*slope,bus.z,bus.yaw)
    s.local.multiply(new T.Matrix4().makeRotationZ(Math.atan(slope)))
    trolley(s)
  }
}
