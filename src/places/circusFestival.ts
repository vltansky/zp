import {circus,festival} from '../civic.ts'
import {circusId,festivalId} from '../civicPlan.ts'
import type {Place} from './place.ts'

// Both silhouettes replace the generic apartment shell at every distance.
export const place:Place={name:'circus-festival',buildings:[
  [circusId,{replace:({b,building,elevation,lod})=>(circus(b,building.p,elevation,lod),true)}],
  [festivalId,{replace:({b,building,elevation,lod})=>(festival(b,building.p,elevation,lod),true)}],
]}
