import {fanatskaLibrary} from '../damYards09LibraryPlan.ts'
import {drawFanatskaLibrary} from '../damYards09Library.ts'
import type {Place} from './place.ts'

export const place:Place={name:'fanatska-library',
  buildings:[[fanatskaLibrary,{shell:({b,building,y,bottom,elevation,lod})=>(drawFanatskaLibrary(b,building.p,y,bottom,elevation,lod),true)}]],
}
