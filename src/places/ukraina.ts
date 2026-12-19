import {ukraina,ukrainaId} from '../ukraina.ts'
import type {Place} from './place.ts'

export const place:Place={name:'ukraina',buildings:[[ukrainaId,{
  shell:({b,ring,y,bottom,lod,cap,elevation})=>(ukraina(b,ring,y,bottom,lod,cap,elevation),true),
}]]}
