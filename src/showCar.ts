import * as T from 'three'
import audi from '../assets/audirs6.glb'
import aveo from '../assets/aveo.glb'
import bmw from '../assets/bmwm5.glb'
import samara from '../assets/samara.glb'
import tavria from '../assets/tavria.glb'
import hunchback from '../assets/zaz965.glb'
import lanos from '../assets/lanos.glb'
import nexia from '../assets/nexia.glb'
import {audiRS6} from './audirs6.ts'
import {aveoCar} from './aveo.ts'
import {bmwM5} from './bmwm5.ts'
import {coachwork} from './coachwork.ts'
import {coat,fitFinish} from './carFinish.ts'
import {occludeCars} from './carOcclusion.ts'
import {dropLampBacking,importCar} from './garage.ts'
import {lada2107} from './lada2107.ts'
import {lanosCar} from './lanos.ts'
import {streetBodies} from './streetFleet.ts'
import {tavriaCar} from './tavria.ts'
import {zaporozhets} from './zaporozhets.ts'
import {zaz965Car} from './zaz965.ts'

const own=async(task:Promise<{car:T.Group}>)=>(await task).car
// Every car of the transport menu in its order.
const builders:readonly (()=>Promise<T.Group>)[]=[
  ()=>own(lada2107()),
  ()=>own(importCar('ВАЗ-2109',samara,4.01,true)),
  ()=>own(tavriaCar(tavria)),
  ()=>own(importCar('Daewoo Nexia',nexia,4.24,true)),
  ()=>Promise.resolve(zaporozhets().car),
  ()=>own(zaz965Car(hunchback)),
  ()=>own(lanosCar(lanos)),
  ...streetBodies,
  ()=>aveoCar(aveo),
  ()=>bmwM5(bmw),
  ()=>audiRS6(audi)
]

/** One finished car of the menu, without the rest of the garage. */
export async function showCar(index:number){
  const car=await builders[index]()
  car.traverse(o=>{if(o instanceof T.Mesh&&o.material.name==='Windows')coat(o.material,'glass')})
  coachwork(car);dropLampBacking(car)
  fitFinish(car)
  occludeCars([car])
  return car
}
