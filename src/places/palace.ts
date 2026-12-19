import {palace} from '../palace.ts'
import {palaceId} from '../palacePlan.ts'
import type {Place} from './place.ts'

export const place:Place={name:'palace',buildings:[[palaceId,{
  replace:({b,building,elevation,lod,cap})=>(palace(b,building,elevation,lod,cap),true),
}]]}
