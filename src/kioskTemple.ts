import * as T from 'three'
import type {Frame} from './kiosk.ts'
import {round} from './detailPlay.ts'
import {kioskAtlas} from './kioskAtlas.ts'
import {kioskSize,type MapDetail} from './mapDetail.ts'

// A unit gable: triangle across local X, extruded along Z, base at y=0.
const gable=(()=>{
  const g=new T.CylinderGeometry(1/Math.sqrt(3),1/Math.sqrt(3),1,3,1).rotateX(-Math.PI/2)
  g.computeBoundingBox()
  const {min,max}=g.boundingBox!
  g.translate(-(min.x+max.x)/2,-min.y,0).scale(1/(max.x-min.x),1/(max.y-min.y),1)
  return g
})()

// The booth at Соборний and Південноукраїнська: rendered walls between four
// fluted corner columns, a dentilled pediment on each side, red metal roofs.
// August 2016 panorama, issue #159.
export function temple({block,face,shadow}:Frame,r:MapDetail,lod:number){
  const {width:w,depth:d}=kioskSize(r),wall=0xe3cfc4,white=0xeceae4,red=0x9c3a33,v=d/2,H=3.75
  block([0,.24,0],w+.12,.6,d+.12,0x43302b)
  block([0,.54+(H-.54)/2,0],w-.5,H-.54,d-.5,wall)
  for(const a of [-1,1])for(const b of [-1,1]){
    const u=a*(w/2-.22),z=b*(d/2-.22)
    block([u,1.86,z],.44,2.64,.44,white,0,round)
    block([u,3.1,z],.56,.16,.56,white)
    if(!lod)for(let k=0;k<8;k++){
      const t=k*Math.PI/4+.2
      block([u+.22*Math.cos(t),1.8,z+.22*Math.sin(t)],.05,2.3,.05,0xd3d0c8,t)
    }
  }
  block([0,3.42,0],w-.1,.5,d-.1,wall)
  block([0,3.78,0],w+.5,.2,d+.5,white)
  // Crossed gables, the red sheet just proud of the white pediments.
  for(const [turn,across,deep] of [[0,w,d],[Math.PI/2,d,w]] as const){
    block([0,3.88,0],across+.44,1.05,deep+.4,white,turn,gable)
    block([0,3.98,0],across+.62,1.06,deep+.24,red,turn,gable)
  }
  if(lod>1)return
  shadow(0,0,w+.4,d+.4)
  if(!lod)for(const side of [-1,1]){
    for(let k=0;k<9;k++){
      block([(k-4)*w/9,3.64,side*(v+.2)],.12,.1,.1,white)
      block([side*(w/2+.2),3.64,(k-4)*d/9],.1,.1,.12,white)
    }
  }
  // Shop window with bottles under a half-lowered shutter and a relief below.
  const atlas=kioskAtlas(),front=v-.25
  const sides:[number,number,number][]=[[0,front,w-1.5],[Math.PI/2,w/2-.25,d-1.5]]
  for(const [turn,out,span] of sides){
    const at=(k:number):[number,number]=>turn?[out+k,0]:[0,out+k]
    const [fu,fv]=at(.02);block([fu,1.9,fv],turn?.06:span+.16,1.9,turn?span+.16:.06,white)
    const [gu,gv]=at(.07);face(gu,1.62,gv,span,1.15,atlas.material,0xffffff,turn,atlas.display.get('drinks')!)
    const [su,sv]=at(.08);block([su,2.55,sv],turn?.05:span,.62,turn?span:.05,0xc9cbc8)
    const [bu,bv]=at(.03);if(!lod)block([bu,.86,bv],turn?.07:span*.8,.24,turn?span*.8:.07,0xc9b6a4)
  }
}
