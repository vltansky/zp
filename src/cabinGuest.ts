import * as T from 'three'
import type {Cockpit} from './cabinDash.ts'
import {hexOf,coatOf,paintCar} from './carPaint.ts'
import type {VipModel} from './vipBodies.ts'

// A street body the player sits in. Its copy rides on the garage car that lends
// the handling, in place of that car's own parts, and leaves without a trace.
export type Guest={key:number;body:T.Object3D;car:T.Group;cockpit:Cockpit}
type Driver=Parameters<typeof coatOf>[0]
const plans:Record<VipModel,()=>Promise<{cockpit:Cockpit}>>={14:()=>import('./cabinBmw.ts'),15:()=>import('./cabinAudi.ts')}
// An Object3D, because the garage spins every Group on its cars as a wheel.
export function guestOf(key:number,made:T.Group,cockpit:Cockpit):Guest{
  const body=new T.Object3D(),car=made.clone()
  body.name='Guest body';body.add(car)
  car.position.set(0,0,0);car.quaternion.identity();car.visible=true
  car.traverse(o=>{if(o instanceof T.Mesh&&!o.geometry.boundingBox)o.geometry.computeBoundingBox()})
  return {key,body,car,cockpit}
}
export function guestCabins(load=(model:VipModel)=>Promise.all([import('./vipBodies.ts').then(m=>m.vipBody(model)),plans[model]()])){
  const ready=new Map<number,Guest>(),asked=new Set<number>()
  const covered=new Set<T.Object3D>()
  let host:T.Object3D|undefined,rider:Guest|undefined
  function leave(occupied=true){
    if(!host||!rider)return
    host.remove(rider.body)
    for(const o of covered)o.visible=occupied||o.name!=='Seated driver'
    covered.clear();host=rider=undefined
  }
  return {
    leave,
    /** The guest for this driver, or nothing while it loads or for garage cars. */
    find(p:Driver&{drive:boolean}){
      const model=p.drive?p.borrowed?.model:undefined
      if(model===undefined||p.borrowed!.bus||!(model in plans))return
      const guest=ready.get(model)
      if(guest||asked.has(model))return guest
      asked.add(model)
      // The garage cabin stays in place until this one is here. After a lost
      // connection the next attempt waits, so that no frame loop floods it.
      load(model as VipModel).then(([body,{cockpit}])=>{ready.set(model,guestOf(model,body,cockpit))},()=>setTimeout(()=>asked.delete(model),8000))
    },
    sit(guest:Guest,on:T.Object3D,p:Driver,place=0){
      if(rider!==guest||host!==on){leave();host=on;rider=guest;on.add(guest.body)}
      // Parts may still join the garage car after a ride has begun. A passenger
      // keeps the driver's figure beside them.
      for(const o of on.children)if(o!==guest.body&&o.visible&&!(place&&o.name==='Seated driver')){o.visible=false;covered.add(o)}
      paintCar(guest.car,hexOf(coatOf(p)))
    }
  }
}
