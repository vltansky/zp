import {instituteBuilding} from '../instituteBuilding.ts'
import {instituteId} from '../institutePlan.ts'
import {instituteYard} from '../instituteYard.ts'
import type {Place} from './place.ts'

export const place:Place={name:'institute',buildings:[[instituteId,{
  replace:({b,building,elevation,lod})=>{
    instituteBuilding(b,building.p,elevation,lod)
    instituteYard(b,elevation,lod)
    return true
  }
}]]}
