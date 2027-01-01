import type {Group} from 'three'
import audi from '../assets/audirs6.glb'
import bmw from '../assets/bmwm5.glb'
import {audiRS6} from './audirs6.ts'
import {bmwM5} from './bmwm5.ts'
import {occludeCars} from './carOcclusion.ts'
import {fitFinish} from './carFinish.ts'
import {coachwork} from './coachwork.ts'

export type VipModel=14|15
export const isVipModel=(model:number):model is VipModel=>model===14||model===15
const bodies=new Map<VipModel,Promise<Group>>()
// The same finish the garage gives its own cars, in the same order.
async function finished(made:Promise<Group>){
  const car=await made
  coachwork(car)
  fitFinish(car)
  occludeCars([car])
  return car
}
// Few players ever see these cars, so nobody downloads them in advance. The
// first request for a body fetches it, and a failed one may be repeated.
export function vipBody(model:VipModel){
  let body=bodies.get(model)
  if(!body){
    body=finished(model===14?bmwM5(bmw):audiRS6(audi))
    bodies.set(model,body)
    body.catch(()=>bodies.delete(model))
  }
  return body
}
