import {plate} from './carFinish.ts'
import {hangWheels,ownBody} from './ownCar.ts'
import {fleetPlates} from './regPlates.ts'

const name='ЗАЗ-965 Запорожець'
// The yellow of the postcards. The exact factory shade is not known.
const enamel=0xf8cf0e
// Axles as in `tracks` of vehiclePose.ts.
const radius=.29,FRONT=-1.155,REAR=.868

// The player's «Горбатий», see docs/car-zaz965.md. It never joins traffic.
export async function zaz965Car(url:string){
  const {car,trim}=await ownBody(url,name,enamel)
  // Bare steel hub caps and five bolts leave nothing to smear at speed.
  car.userData.plainRims=true
  // Neither bumper was made for the long plate of today, so owners hang it
  // on the blade by two bolts.
  trim.box('plastic',0,.349,-1.6705,.532,.124,.008,.003)
  trim.box('plastic',0,.373,1.6705,.532,.124,.008,.003)
  const fittings=trim.mesh()
  // Bumpers and chrome lie closer to the metal than one cell of the occlusion
  // grid (3 cm), which painted black blots round them.
  fittings.userData.thin=true
  car.add(fittings)
  const front=plate(fleetPlates[name]),rear=front.clone()
  front.position.set(0,.349,-1.6765);front.rotation.y=Math.PI
  rear.position.set(0,.373,1.6765)
  car.add(front,rear)
  hangWheels(car,'zaz965',radius,.135,FRONT,REAR,.576)
  return {car,radius}
}
