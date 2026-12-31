import * as T from 'three'
import {carIndex} from './carChoice.ts'
import {coat} from './carFinish.ts'
import {tr} from './i18n.ts'
import type {StreetCar} from './takeCar.ts'

// Colours a player gives to a car. Other players receive the place in this
// list, see sharedRide.ts, so only append. Place 0 is the factory colour.
// Common enamels of Soviet and Ukrainian cars. The names say only the colour.
export const colours:readonly {id:string;name:string;hex:number}[]=[
  {id:'white',name:tr('Біла'),hex:0xd9dad3},{id:'silver',name:tr('Срібляста'),hex:0xa9adb0},{id:'grey',name:tr('Сіра'),hex:0x4a4d52},{id:'black',name:tr('Чорна'),hex:0x17181a},
  {id:'beige',name:tr('Бежева'),hex:0xc9b991},{id:'yellow',name:tr('Жовта'),hex:0xfdc900},{id:'orange',name:tr('Помаранчева'),hex:0xc4541a},{id:'red',name:tr('Червона'),hex:0xa3201a},
  {id:'cherry',name:tr('Вишнева'),hex:0x4f1420},{id:'sky',name:tr('Блакитна'),hex:0x5d9fc4},{id:'blue',name:tr('Синя'),hex:0x1f3f7d},{id:'teal',name:tr('Бірюзова'),hex:0x2f7f80},
  {id:'green',name:tr('Темно-зелена'),hex:0x23422f},{id:'olive',name:tr('Оливкова'),hex:0x5c6036}
]
// Every car of the menu in its order, with the factory colour of its swatch.
export const factory:readonly [key:string,hex:number][]=[
  ['2107',0xc2ac8a],['2109',0x852124],['tavria',0x7c9790],['nexia',0x39435a],['zaz968',0x299cdb],['zaz965',0xfdc900],['lanos',0xb6941a],
  ['2104',0x5d84a3],['2101',0xefeee9],['octavia',0xa9adb0],['aveo',0xa9adb0]
]

type Driver={model:number;borrowed?:StreetCar;coat?:number}
const place='zp-car-colours'
let kept:{[car:string]:string}|undefined
export function readColours(text:string|null|undefined,purse?:string|null):{[car:string]:string}{
  const read=(s:string|null|undefined):{[k:string]:unknown}=>{
    try{const data:unknown=JSON.parse(s??'');return data&&typeof data==='object'?data as {[k:string]:unknown}:{}}catch{return {}}// Nothing saved, or edited by hand.
  }
  if(text)return Object.fromEntries(Object.entries(read(text)).filter((e):e is [string,string]=>factory.some(f=>f[0]===e[0])&&colours.some(c=>c.id===e[1])))
  // Paint once came from the shop, one for three cars at a time.
  const {paint}=read(purse),id=typeof paint==='string'?paint.replace('paint-',''):''
  return colours.some(c=>c.id===id)?{tavria:id,zaz965:id,lanos:id}:{}
}
const saved=()=>{
  if(kept)return kept
  try{kept=readColours(localStorage.getItem(place),localStorage.getItem('zp-purse'))}catch{kept={}}// Blocked storage: lives until the page closes.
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
  try{localStorage.setItem(place,JSON.stringify(all))}catch{}// Full or revoked storage.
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
