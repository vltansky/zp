import {barykadnaTower,barykadnaTowerId} from '../barykadnaTower.ts'
import type {Place} from './place.ts'

export const place:Place={name:'barykadna-tower',buildings:[[barykadnaTowerId,{
  replace:({b,building,elevation,lod,cap})=>!!building.height&&(barykadnaTower(b,building.p,building.height,elevation,lod,cap),true),
}]]}
