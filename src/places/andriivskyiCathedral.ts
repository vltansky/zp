import {drawBellTower,drawCathedral} from '../andriivskyiCathedral.ts'
import {bellTowerId,cathedralId} from './entrances/andriivskyiCathedral.ts'
import type {Place} from './place.ts'

export const place:Place={name:'andriivskyi-cathedral',buildings:[
  [cathedralId,{replace:({b,building,elevation,lod})=>drawCathedral(building,b,elevation,lod)}],
  [bellTowerId,{replace:({b,building,elevation,lod})=>drawBellTower(building,b,elevation,lod)}]
]}
