import {mcDrive} from '../mcDrive.ts'
import {mcdonalds} from '../mcdonalds.ts'
import type {Place} from './place.ts'

export const place:Place={name:'mcdonalds',buildings:[[428980449,{
  shell:({b,ring,y,bottom,lod,cap,elevation})=>(mcDrive(b,elevation,lod),mcdonalds(b,ring,y,bottom,lod,cap),true),
}]]}
