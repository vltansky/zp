import {drawMetalurhivFlowerPavilion,metalurhivFlowerPavilion} from '../metalurhivFlowerPavilion.ts'
import type {Place} from './place.ts'

export const place:Place={name:'metalurhiv-flower-pavilion',buildings:[[metalurhivFlowerPavilion,{
  replace:({b,building,elevation,lod})=>building.p.length===4&&(drawMetalurhivFlowerPavilion(building,b,elevation,lod),true),
}]]}
