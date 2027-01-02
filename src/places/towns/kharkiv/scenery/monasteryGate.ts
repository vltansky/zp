import * as T from 'three'
import {solidBox,type Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'
import {spot} from '../parts/paving.ts'

// The gate closes the gap between number 8 and number 6. Local x runs south
// to north along the street and z towards the street.
const plan={p:[27989.4,12562.45] as Point,yaw:Math.PI/2}
const GREEN=0xb4c09c,STONE=0xe3dccd,IRON=0x2a2c2d,RELIEF=0xd2cbbb
const gable=new T.ExtrudeGeometry(new T.Shape([[-.5,0],[.5,0],[0,1]].map(([x,y])=>new T.Vector2(x,y))),{depth:1,bevelEnabled:false}).translate(0,0,-.5)
const onion=new T.LatheGeometry([[.3,0],[.3,.35],[.72,.75],[.78,1.1],[.55,1.6],[.2,2],[.04,2.6]].map(([r,y])=>new T.Vector2(r,y)),12)
const box=(id:string,x:number,w:number,d:number)=>solidBox(`scene/monastery-kharkiv/${id}`,spot(plan,x,0),w,d,Math.cos(plan.yaw),-Math.sin(plan.yaw))

export const scene:Scene={
  name:'kharkiv-monastery-gate',
  points:[[27986,12558],[27993,12558],[27993,12567],[27986,12567]],
  solids:[
    box('north-pier',3.05,2.1,1.1),
    box('south-pier',-3.05,2.1,1.1),
    // The bell tower is not on the map, so the cathedral draws it and this stops the car.
    solidBox('scene/monastery-kharkiv/bell-tower',[27881.6,12592.8],12.2,12.2)
  ],
  margin:20,
  draw(w,s){
    s.at(plan.p[0],w.ground(...plan.p),plan.p[1],plan.yaw)
    for(const k of [-1,1]){
      s.put(k*2.5,2.6,0,1,6.2,1,GREEN)
      s.put(k*2.5,2.7,.5,.6,5.6,.25,STONE)
      s.put(k*2.5,.5,.5,.8,1.4,.4,STONE)
      s.put(k*2.5,5.05,.5,.85,.3,.42,STONE)
      // Low side bays with a small dark door and a scrolled top.
      s.put(k*3.6,1.7,-.05,1.3,4,.6,GREEN)
      s.put(k*3.6,3.75,-.05,1.3,.22,.8,STONE)
      s.put(k*3.35,4.15,-.05,.75,.6,.5,STONE)
      s.put(k*3.6,1.1,.27,.75,2.3,.06,STONE)
      s.put(k*3.6,1.05,.32,.55,2.1,.06,IRON)
      // Open iron leaves folded back into the yard.
      for(let i=0;i<8;i++)s.put(k*1.95,1.5,-.6-i*.22,.05,3,.05,IRON)
      for(const y of [.25,1.4,2.9])s.put(k*1.95,y,-1.4,.06,.08,1.7,IRON)
    }
    s.put(0,5,0,4.1,1.4,.9,GREEN)
    s.put(0,4.35,.47,4.1,.25,.12,STONE)
    s.put(0,5.1,.47,3.6,.3,.06,RELIEF)
    s.put(0,5.85,.05,6.5,.35,1.5,STONE)
    s.put(0,6.02,.05,6.5,1.75,1.3,STONE,gable)
    s.put(0,6.1,.1,5.2,1.35,1.35,RELIEF,gable)
    s.put(0,6.55,.78,.75,1.05,.1,STONE)
    s.put(0,6.5,.84,.42,.75,.06,0x6a5142)
    s.put(0,7.35,-.5,2.1,1.2,1.3,0x3b3b3c)
    s.put(0,7.85,-.5,1,1,1,0x38383a,onion)
    s.put(0,11.1,-.5,.07,1.7,.07,0xc8a03c)
    s.put(0,11.45,-.5,.75,.07,.07,0xc8a03c)
  }
}
