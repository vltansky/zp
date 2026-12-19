import {damYards05Mass} from '../damYards05Plan.ts'
import {damYards05Walls} from '../damYards05Buildings.ts'
import type {BuildingHooks,Place} from './place.ts'

const hooks:BuildingHooks={shell:({b,building,ring,y,bottom,top,roof,tint,lod,cap})=>{
  cap(b,ring,top,roof)
  b.glass.residential=false
  damYards05Walls(b,building.id,ring,y,bottom,top,tint,lod)
  return true
}}
export const place:Place={name:'dam-yards-05',buildings:[...damYards05Mass.keys()].map(id=>[id,hooks] as const)}
