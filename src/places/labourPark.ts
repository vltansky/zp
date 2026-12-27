import {drawParkCafe,parkCafeId} from '../labourCafe.ts'
import {drawOlgaChapel,olgaChapelId} from '../olgaChapel.ts'
import {drawRossiya,rossiyaId} from '../rossiya.ts'
import type {Place} from './place.ts'

export const place:Place={name:'labour-park',buildings:[
  [parkCafeId,{replace:drawParkCafe}],
  [rossiyaId,{replace:({b,building,elevation,lod,cap})=>drawRossiya(building,b,elevation,lod,cap)}],
  [olgaChapelId,{replace:({b,building,elevation,lod,cap})=>drawOlgaChapel(building,b,elevation,lod,cap)}],
]}
