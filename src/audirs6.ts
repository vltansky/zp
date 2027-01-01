import {plate} from './carFinish.ts'
import {hangWheels,ownBody} from './ownCar.ts'
import {fleetPlates} from './regPlates.ts'

const name='Audi RS6'
// Axles ahead of and behind the origin, and half the track.
export const audiAxles=[1.48,1.366,.812] as const

// The saloon for VIP members, see docs/car-audirs6.md.
export async function audiRS6(url:string){
  const {car,trim}=await ownBody(url,name,0x8d9196)
  car.userData.own=false
  const fittings=trim.mesh()
  // As on the Lanos: lamps lie closer to the metal than one occlusion cell.
  fittings.userData.thin=true
  car.add(fittings)
  const front=plate(fleetPlates[name]),rear=front.clone()
  front.position.set(0,.487,-2.467);front.rotation.y=Math.PI
  rear.position.set(0,.862,2.38)
  car.add(front,rear)
  const [ahead,behind,half]=audiAxles
  hangWheels(car,'audirs6',.345,.255,-ahead,behind,half)
  return car
}
