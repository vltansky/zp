import {praktikPavilion} from '../metalYardsCorners.ts'
import {drawPraktikPavilion} from '../praktikPavilion.ts'
import type {Place} from './place.ts'

export const place:Place={name:'praktik-pavilion',buildings:[[praktikPavilion,{
  replace:({b,building,elevation,lod,cap})=>{
    const {p}=building
    if(p.length!==4)return false
    drawPraktikPavilion(building,[p[3],p[2],p[1],p[0]],b,elevation,lod,cap)
    return true
  },
}]]}
