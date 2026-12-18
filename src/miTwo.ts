import * as T from 'three'
import type {Site} from './landmarks.ts'
import type {World} from './geography.ts'
import {roofExhibits} from './roofExhibits.ts'

const round=new T.SphereGeometry(.5,18,12)
const wheel=new T.CylinderGeometry(.5,.5,1,16)
const boom=new T.CylinderGeometry(.17,.55,1,12)
const horizontal=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-1.39)
const yellow=0xf1ad1e,blue=0x3182ae,metal=0x525760,dark=0x292e35,glass=0xacc9d2

export function miTwo(w:World,s:Site,group:T.Group){
  for(const {x,y,z} of roofExhibits(w)){
    // The club's river end narrows at the surveyed roof. The raised
    // curved parapet hides the landing gear from the street below.
    s.at(x,y,z,.025)
    const fascia=0x565558
    for(let j=0;j<16;j++){
      const u=(j+.5)/16
      const h=.26+.46*Math.sin(Math.PI*u)
      s.put(-4.3+9.6*u,h/2,2.04,.61,h,.42,fascia)
      s.put(-4.3+9.6*u,h+.045,2.04,.61,.09,.49,dark)
    }
    const base=Math.min(-6.7,w.ground(x+3.5,z+3.1)-y-.4)
    for(let j=0;j<12;j++){
      const u=(j+.5)/12,h=1.04-2.23*u
      s.put(1.6+3.8*u,(h+base)/2,2.49,.33,h-base,1.43,fascia)
    }
    s.bar(1.56,1.05,3.21,5.44,-1.23,3.21,.18,metal)
    s.bar(1.56,1.05,3.21,4.56,-6.7,3.21,.32,0xaba7a6)
    s.put(1.57,(base+1.05)/2,3.2,.15,1.05-base,.26,metal)
    s.put(5.35,(base-1.2)/2,1.1,.17,-1.2-base,4.1,fascia)
    s.put(0,.22,0,7.52,.48,3.76,0x67666a)
    s.put(0,.49,0,7.6,.08,3.84,metal)
    for(const side of [-1,1]){
      for(const forward of [true,false]){
        const u=forward?-2.41:1.02,v=(forward?.27:1.08)*side
        s.bar(u,.8,v,u+.18,1.68,v*.66,.087,metal)
        s.put(u,.8,v,.54,.19,.54,dark,wheel,undefined,0,horizontal)
        s.put(u,.8,v,.24,.2,.24,metal,wheel,undefined,0,horizontal)
      }
    }
    s.put(-.54,2.17,0,6.69,2.32,2.44,yellow,round)
    s.put(-2.42,2.07,0,3.32,1.91,2.23,yellow,round)
    s.put(-1.01,1.48,0,5.57,.93,2.11,blue,round)
    s.put(-3.96,2,0,.49,.34,.53,metal,round)
    for(const side of [-1,1]){
      s.put(-3.52,2.46,.47*side,.29,1.03,.93,glass,round,undefined,0,
        new T.Quaternion().setFromEuler(new T.Euler(0,side*.42,-.68)))
      s.put(-2.69,2.44,.99*side,1.12,.8,.16,glass,round,undefined,side*.3)
      for(let i=0;i<4;i++){
        const u=-1.58+i*.89,v=side*(1.19-.056*(u+.54)**2)
        s.put(u,2.395,v,.64,.58,.083,glass,undefined,undefined,side*.1*(u+.54))
      }
      s.put(-.38,3.34,side*.465,3.65,1.11,.94,yellow,round)
      s.put(-.42,3.64,side*.48,3.06,.61,.91,blue,round)
      s.put(-1.93,3.47,.47*side,.24,.5,.67,metal,round)
      s.bar(.74,3.44,.56*side,1.21,3.51,.89*side,.35,metal)
    }
    s.put(4.45,2.72,0,1,6.32,1,blue,boom,undefined,0,tilt)
    s.bar(1.87,2.94,0,7.58,3.34,0,.16,yellow)
    s.bar(7.22,3.11,0,7.84,4.66,0,.37,blue)
    s.put(6.15,3.04,0,.63,.09,2.53,yellow)
    s.bar(7.71,4.37,-.18,7.71,4.37,.44,.16,metal)
    {
      const angle=.32
      const dx=1.17*Math.cos(angle),dy=1.17*Math.sin(angle)
      s.bar(7.71-dx,4.37-dy,.43,7.71+dx,4.37+dy,.43,.094,dark)
    }
    s.bar(-.33,3.55,0,-.33,4.44,0,.21,metal)
    s.put(-.33,4.31,0,.82,.21,.82,metal,wheel)
    for(let i=0;i<3;i++){
      const a=.13+i*2*Math.PI/3
      s.put(-.33+3.64*Math.cos(a),4.37,-3.64*Math.sin(a),6.85,.066,.34,dark,undefined,undefined,a)
    }
  }
  s.finish(group)
}
