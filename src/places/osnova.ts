import {osnovaId} from '../edu/osnovaPlan.ts'
import {osnovaFacade} from '../edu/osnovaFacade.ts'
import type {Place} from './place.ts'

export const place:Place={name:'osnova',buildings:[[osnovaId,{
  facade:({b,building,ring,bottom,top,elevation,lod})=>(osnovaFacade(b,building,ring,bottom,top,elevation,lod),true),
}]]}
