import {sobornyi153East} from '../sobornyi153Plan.ts'
import {zvezdaVostoka} from '../sobornyi153.ts'
import type {Place} from './place.ts'

// Adds the basement restaurant entrance, then lets the generic Matorin facades draw the wing.
export const place:Place={name:'sobornyi-153',buildings:[[sobornyi153East,{
  facade:({b,building,elevation,lod})=>(zvezdaVostoka(b,building,elevation,lod),false),
}]]}
