import {plate} from './carFinish.ts'
import {hangWheels,ownBody} from './ownCar.ts'
import {fleetPlates} from './regPlates.ts'
import {tracks} from './vehiclePose.ts'

const name='Chevrolet Aveo'
const radius=.289

// The street's Aveo, see docs/car-aveo.md. Traffic repaints it, so the enamel
// here only shows until the first car drives.
export async function aveoCar(url:string){
  const {car,trim}=await ownBody(url,name,0xffffff)
  // Nobody sees this cabin from within.
  car.userData.own=false
  trim.box('plastic',0,.505,-2.166,.534,.126,.014,.004)
  trim.box('plastic',0,.850,2.026,.530,.120,.012,.003)
  const fittings=trim.mesh()
  // As on the Lanos: lamps lie closer to the metal than one occlusion cell.
  fittings.userData.thin=true
  car.add(fittings)
  const front=plate(fleetPlates[name]),rear=front.clone()
  front.position.set(0,.505,-2.1745);front.rotation.y=Math.PI
  rear.position.set(0,.850,2.0335)
  car.add(front,rear)
  const [ahead,behind,half]=tracks[10]
  hangWheels(car,'aveo',radius,.185,-ahead,behind,half)
  return car
}
