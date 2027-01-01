import type {StreetCar} from './takeCar.ts'
import {tuneOf} from './carTune.ts'

// The first seven menu entries are also handling profiles. Extra bodies use
// the same controls and cabin as when picked up in traffic.
export const streetHandling=[0,1,2,3,0,0,3,4,5,6,3,3,3,3,0,3]
const extra=[
  {name:'VAZ-2104',model:4,paint:.83},
  {name:'VAZ-2101',model:5,paint:.04},
  {name:'Škoda Octavia',model:6,paint:.32},
  {name:'Chevrolet Aveo',model:10,paint:.32},
  {name:'BMW M5',model:14,paint:.5,vip:true},
  {name:'Audi RS6',model:15,paint:.5,vip:true}
]
const first=7
// Only members with a VIP or admin pass may drive these, see vipCars.ts.
export const vipCar=(index:number)=>!!extra[index-first]?.vip
type Car={model:number;borrowed?:StreetCar;coat?:number}
export const carNames=(garage:string[])=>[...garage,...extra.map(c=>c.name)]
export const profileFor=(index:number)=>streetHandling[extra[index-first]?.model]??index
export const drivenBy=(index:number)=>tuneOf(profileFor(index),extra[index-first]?.model)?.drive??'front'
export function carIndex({model,borrowed}:Car){
  const i=borrowed&&!borrowed.bus?extra.findIndex(c=>c.model===borrowed.model):-1
  return i<0?model:first+i
}
export function selectCar(p:Car,index:number){
  const car=extra[index-first]
  p.model=profileFor(index)
  p.coat=undefined
  p.borrowed=car?{model:car.model,paint:car.paint,seed:.5,metres:0,parked:false,selected:true}:undefined
}
