import * as T from 'three'
import {coat} from '../carFinish.ts'
import {wheelGeometry} from '../carWheels.ts'
import {worn} from './wallet.ts'
import {paints,rims} from './wares.ts'

// Paint and wheels from the shop on the player's own Tavria, ZAZ-965 and Lanos. The
// street's cars were copied from the same models, so nothing shared changes:
// the body gets a material of its own, a wheel only another buffer.
export function dress(cars:readonly T.Object3D[]){
  const paint=paints.find(p=>p.id===worn('paint')),rim=rims.find(r=>r.id===worn('wheels'))
  for(const car of cars)if(car.userData.own)car.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const {enamel,tyre}=o.userData as {enamel?:number;tyre?:[number,number]}
    if(enamel!==undefined&&o.material instanceof T.MeshStandardMaterial){
      if(!paint&&!o.userData.mine)return
      if(!o.userData.mine){
        o.material=o.material.clone();coat(o.material as T.MeshStandardMaterial,'paint');o.userData.mine=true
      }
      (o.material as T.MeshStandardMaterial).color.setHex(paint?.hex??enamel)
    }else if(tyre){
      if(!rim&&!o.userData.factory)return
      o.userData.factory??=o.geometry
      o.geometry=rim?wheelGeometry(rim.style,...tyre):o.userData.factory as T.BufferGeometry
    }
  })
}
