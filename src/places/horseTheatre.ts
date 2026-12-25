import {hangarId,millId,tavernId,theatreId} from '../khortytsia/plans/horseTheatre.ts'
import type {BuildingHooks,Place} from './place.ts'

// The theatre is an open yard, so none of its outlines is an apartment shell.
// src/khortytsia/horseTheatre.ts draws all four as one streamed site.
const hooks:BuildingHooks={replace:()=>true}
export const place:Place={name:'khortytsia-horse-theatre',
  buildings:[theatreId,tavernId,hangarId,millId].map(id=>[id,hooks] as const)}
