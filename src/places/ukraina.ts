import {ukrainaId} from './entrances/ukraina.ts'
import {ukraina} from '../ukraina.ts'
import type {Place} from './place.ts'

export const place:Place={name:'ukraina',buildings:[[ukrainaId,{
  shell:({b,ring,y,bottom,lod,cap,elevation,building})=>(ukraina(b,ring,y,bottom,lod,cap,elevation,building.entrances),true),
}]]}
