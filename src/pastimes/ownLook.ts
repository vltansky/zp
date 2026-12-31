import * as T from 'three'
import {wheelGeometry,type WheelStyle} from '../carWheels.ts'
import {worn} from './wallet.ts'
import {rims} from './wares.ts'

// Wheels from the shop on the player's own Tavria, ZAZ-965 and Lanos. The
// street's cars were copied from the same models, so nothing shared changes:
// a wheel only gets another buffer. Colours are in carPaint.ts.
export function dress(cars:readonly T.Object3D[]){
  const rim=rims.find(r=>r.id===worn('wheels'))
  for(const car of cars)if(car.userData.own)car.traverse(o=>{
    const {tyre,style}=o.userData as {tyre?:[number,number];style?:WheelStyle}
    if(o instanceof T.Mesh&&tyre&&style)o.geometry=wheelGeometry(rim?.style??style,...tyre)
  })
}
