import * as T from 'three'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// The mapped node stands in front of the portico and looks away from it.
const centre:Point=[26904.7,-13550.92],out:Point=[-.9641,-.2655],yaw=Math.atan2(out[0],out[1])
const stone=0xcfccc4,grey=0xa5a7a6,cast=0x735a50
const taper=new T.CylinderGeometry(.56,.72,1,4,1,false,Math.PI/4),orb=new T.SphereGeometry(.5,14,10),cap=new T.CylinderGeometry(.5,.45,1,16)

const scene:Scene={name:'mykolaivFleetBarracksBust',points:[centre],margin:3,
  solids:[solidBox('scene/fleet-barracks-bust',centre,2,2,out[0],out[1])],draw(w,s){
  const [x,z]=centre,ring=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([a,b])=>w.ground(x+a,z+b))
  const y=w.ground(x,z),sink=y-Math.min(...ring)+.2
  s.at(x,y,z,yaw)
  s.put(0,(.25-sink)/2,0,2,.25+sink,2,grey)
  s.put(0,.42,0,1.55,.34,1.55,stone)
  s.put(0,1.6,0,1.15,2.05,1.15,stone,taper)
  s.put(0,2.68,0,1.08,.16,1.08,grey)
  s.put(0,2.84,0,.44,.2,.36,cast)
  // An anonymous sailor: uniformed shoulders, moustached head, flat peaked cap.
  s.put(0,3.16,0,1,.52,.5,cast,orb)
  s.put(0,3.02,0,.78,.34,.46,cast,cap)
  s.put(0,3.42,0,.25,.26,.25,cast,cap)
  s.put(0,3.7,.02,.38,.56,.46,cast,orb)
  s.put(0,3.67,.25,.07,.14,.08,cast,orb)
  s.put(0,3.58,.21,.18,.05,.09,cast,orb)
  s.put(0,3.9,0,.43,.09,.47,cast,cap)
  s.put(0,3.97,0,.49,.09,.52,cast,cap)
  s.put(0,3.86,.22,.34,.03,.2,cast,orb)
}}
export {scene}
