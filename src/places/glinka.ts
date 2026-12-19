import {glinka} from '../glinka.ts'
import {glinkaId} from '../quarter07.ts'
import type {Place} from './place.ts'

export const place:Place={name:'glinka',
  buildings:[[glinkaId,{shell:({b,ring,y,bottom,lod,elevation})=>(glinka(b,ring,y,bottom,lod,elevation),true)}]],
}
