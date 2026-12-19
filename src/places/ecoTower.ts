import {ecoTower} from '../ecoTower.ts'
import {shopfronts} from '../storefronts.ts'
import type {Place} from './place.ts'

export const place:Place={name:'eco-tower',buildings:[[179269646,{
  shell:({b,building,ring,y,bottom,lod,cap,elevation})=>(ecoTower(b,ring,y,bottom,lod,elevation,shopfronts.get(building),cap),true),
}]]}
