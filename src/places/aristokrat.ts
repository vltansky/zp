import {aristokrat} from '../aristokrat.ts'
import {aristokratId} from '../aristokratPlan.ts'
import type {Place} from './place.ts'

export const place:Place={name:'aristokrat',buildings:[[aristokratId,{
  replace:({b,building,elevation,lod})=>(aristokrat(b,building,elevation,lod),true),
}]]}
