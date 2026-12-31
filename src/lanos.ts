import {plate} from './carFinish.ts'
import {hangWheels,ownBody} from './ownCar.ts'
import {fleetPlates} from './regPlates.ts'

const name='Daewoo Lanos'
// Gold, after a taxi photographed in Zaporizhzhia. Read by eye.
const enamel=0xb6941a
// Axles as in `tracks` of vehiclePose.ts.
const radius=.288,FRONT=-1.28,REAR=1.24

// The player's Lanos, see docs/car-lanos.md. It never joins traffic.
export async function lanosCar(url:string){
  const {car,trim}=await ownBody(url,name,enamel)
  // Plastic frames from the dealer carry both plates.
  trim.box('plastic',0,.452,-2.1235,.536,.128,.012,.004)
  trim.box('plastic',0,.722,2.0045,.530,.120,.010,.003)
  const fittings=trim.mesh()
  // Lamps and rubbers lie closer to the metal than one cell of the occlusion
  // grid, as on the ZAZ-965.
  fittings.userData.thin=true
  car.add(fittings)
  const front=plate(fleetPlates[name]),rear=front.clone()
  front.position.set(0,.452,-2.1305);front.rotation.y=Math.PI
  rear.position.set(0,.722,2.0105)
  car.add(front,rear)
  hangWheels(car,'lanos',radius,.17,FRONT,REAR,.695)
  return {car,radius}
}
