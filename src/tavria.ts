import * as T from 'three'
import {plate} from './carFinish.ts'
import {hangWheels,ownBody} from './ownCar.ts'
import {fleetPlates} from './regPlates.ts'

const tavriaName='ЗАЗ-1102 Таврія'
// Pale grey-green enamel of the player's car. Traffic paints its own.
const enamel=0x7c9790
// Axles as in `tracks` of vehiclePose.ts.
const radius=.272,FRONT=-1.17,REAR=1.15

export async function tavriaCar(url:string){
  const {car,trim}=await ownBody(url,tavriaName,enamel)
  // Traffic needs a third of the triangles, see trafficModel().
  car.userData.near=.003
  for(const s of [-1,1])trim.box('rubber',s*.655,.19,REAR+.335,.165,.23,.009,.003,-.09)
  // The aerial of the period stands on the driver's front wing.
  trim.box('plastic',-.60,.868,-.80,.022,.014,.022,.006)
  trim.add(new T.CylinderGeometry(.0015,.0026,.74,5,1,true).translate(0,.37,0).rotateX(.42).translate(-.60,.87,-.80),'steel')
  car.add(trim.mesh())
  const front=plate(fleetPlates[tavriaName]),rear=front.clone()
  front.position.set(0,.507,-1.8565);front.rotation.y=Math.PI
  rear.position.set(0,.687,1.8175)
  car.add(front,rear)
  hangWheels(car,'tavria',radius,.155,FRONT,REAR,.655)
  return {car,radius}
}
