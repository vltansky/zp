import {drawEcoServiceRoof,ecoServiceRoof} from '../gagarinYardsSector27.ts'
import type {Place} from './place.ts'

export const place:Place={name:'eco-service-roof',buildings:[[ecoServiceRoof,{
  shell:({b,building,ring,y,bottom})=>building.roof==='skillion'&&!!building.height&&ring.length===4
    &&(drawEcoServiceRoof(b,ring,y,bottom,building.height),true),
}]]}
