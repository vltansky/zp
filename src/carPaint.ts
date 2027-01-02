import {bodyMaterial,exterior,tunedMaterial,untuned} from './tuningFinish.ts'
import type {District} from './publicStyle.ts'
import * as T from 'three'
import {coat} from './carFinish.ts'
import {personalPlate} from './plateMaterial.ts'

export {coatOf,colours,factory,hexOf,readColours,setCoat} from './carCoat.ts'

// The street's cars and other players' cars share materials with the garage,
// so paint is always a copy, one for each colour of each body.
export const enamelNames=new Set(['CarBody','Sedan enamel','ZAZ enamel','material_12','.019','primary'])
const origin=new WeakMap<T.Material,T.MeshStandardMaterial>()
const copies=new WeakMap<T.Material,Map<number,T.MeshStandardMaterial>>()
export function refreshPanes(car:T.Object3D){
  if(!last.has(car))return
  const colour=last.get(car)
  last.delete(car)
  paintCar(car,colour,personalised.get(car),areas.get(car),finishes.get(car))
}
const last=new WeakMap<T.Object3D,number|undefined>()
/** The material a body left the factory with. */
export function factoryPaint<M extends T.Material>(material:M){
  // A finish can wrap a custom paint. Undo both layers before recolouring
  // or handing a cloned car to another player.
  const base=untuned(material)
  return (origin.get(base) as M|undefined)??base
}
function painted(base:T.MeshStandardMaterial,hex:number){
  let list=copies.get(base)
  if(!list)copies.set(base,list=new Map())
  let m=list.get(hex)
  if(!m){
    m=base.clone()
    // Paint drawn into an atlas is replaced by the shader, see `coat`.
    if(base.userData.enamel){
      m.userData.repaint=hex
      if(enamelNames.has(m.name))m.color.setHex(0xffffff)
    }else m.color.setHex(hex)
    coat(m,'paint')
    list.set(hex,m);origin.set(m,base)
  }
  return m
}
const personalised=new WeakMap<T.Object3D,string>()
const finishes=new WeakMap<T.Object3D,number>()
const areas=new WeakMap<T.Object3D,District>()
/** Paints one car, or returns it to the factory colour. Cheap when nothing changed. */
export function paintCar(car:T.Object3D,hex?:number,personal='',area?:District,tuning=0){
  if(last.has(car)&&last.get(car)===hex&&(personalised.get(car)??'')===personal&&areas.get(car)===area&&finishes.get(car)===tuning)return
  finishes.set(car,tuning)
  if(area)areas.set(car,area)
  else areas.delete(car)
  if(personal)personalised.set(car,personal)
  else personalised.delete(car)
  last.set(car,hex)
  car.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
    const base=factoryPaint(o.material)
    if(o.userData.rimSurface||base.userData.carPane){
      o.material=tunedMaterial(exterior(car,base),!!o.userData.rimSurface,tuning)
      return
    }
    // Traffic snapshots and peer clones must always recover the original plate.
    if(base.userData.registration){
      o.material=personal||area?personalPlate(base.userData.registration,car,personal,area):base
      if(personal||area)origin.set(o.material,base)
      return
    }
    if(o.userData.enamel===undefined&&!base.userData.enamel&&!enamelNames.has(base.name))return
    const colour=hex===undefined?base:painted(base,hex)
    o.material=bodyMaterial(colour,tuning)
  })
}
