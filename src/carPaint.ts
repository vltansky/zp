import * as T from 'three'
import {carIndex} from './carChoice.ts'
import {coat} from './carFinish.ts'
import {colours,coloursKey,factory,readColours} from './palette.ts'
import type {StreetCar} from './takeCar.ts'

export {colours,factory,readColours} from './palette.ts'

type Driver={model:number;borrowed?:StreetCar;coat?:number}
let kept:{[car:string]:string}|undefined
const saved=()=>{
  if(kept)return kept
  try{kept=readColours(localStorage.getItem(coloursKey),localStorage.getItem('zp-purse'))}catch{kept={}}// Blocked storage: lives until the page closes.
  return kept
}
/** The colour of the car at hand as a place in `colours` from one, 0 for the factory's. */
export function coatOf(p:Driver){
  if(p.borrowed&&!p.borrowed.selected)return p.borrowed.coat??0
  if(p.coat!==undefined)return p.coat
  const id=saved()[factory[carIndex(p)]?.[0]]
  return id?colours.findIndex(c=>c.id===id)+1:0
}
export const hexOf=(n:number)=>colours[n-1]?.hex
export function setCoat(p:Driver,n:number){
  // A car taken in the street keeps its colour until it is left behind.
  if(p.borrowed&&!p.borrowed.selected){p.borrowed.coat=n;return}
  p.coat=undefined
  const all=saved(),key=factory[carIndex(p)][0]
  if(n)all[key]=colours[n-1].id
  else delete all[key]
  try{localStorage.setItem(coloursKey,JSON.stringify(all))}catch{}// Full or revoked storage.
}

// The street's cars and other players' cars share materials with the garage,
// so paint is always a copy, one for each colour of each body.
export const enamelNames=new Set(['CarBody','Sedan enamel','ZAZ enamel','material_12','.019','primary'])
const origin=new WeakMap<T.Material,T.MeshStandardMaterial>()
const copies=new WeakMap<T.Material,Map<number,T.MeshStandardMaterial>>()
const last=new WeakMap<T.Object3D,number|undefined>()
/** The material a body left the factory with. */
export const factoryPaint=<M extends T.Material>(m:M)=>(origin.get(m) as M|undefined)??m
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
/** Paints one car, or returns it to the factory colour. Cheap when nothing changed. */
export function paintCar(car:T.Object3D,hex?:number){
  if(last.has(car)&&last.get(car)===hex)return
  last.set(car,hex)
  car.traverse(o=>{
    if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
    const base=factoryPaint(o.material)
    if(o.userData.enamel===undefined&&!base.userData.enamel&&!enamelNames.has(base.name))return
    o.material=hex===undefined?base:painted(base,hex)
  })
}
