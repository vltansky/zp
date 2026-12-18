import type {Staircase} from '../entrances.ts'
import type {Batches} from '../masonry.ts'
import type {Lod} from '../streamPolicy.ts'
import type {Building,Elevation,Point} from '../types.ts'

// Same call shape as prospectBuilding and gymnasiumBuilding. Called after
// the roof cap; the renderer owns every wall of the footprint at this lod.
export type FacadeRenderer=(b:Batches,building:Building,ring:Point[],bottom:number,top:number,elevation:Elevation,lod:Lod)=>void

// Everything one educational workstream would otherwise add to the shared
// registries. Keys are OSM building ways; a later workstream never repeats
// an ID claimed by another (qa/edu.spec.ts).
export interface EduWorkstream{
  // Kept out of the generic institution archetype (institutionPlan.ts bespoke).
  bespoke:readonly number[]
  // Map label and school use (schoolSites.ts schools). Overrides an existing number.
  schoolNumbers:ReadonlyMap<number,number>
  // Attached classroom blocks without their own label (schoolSites.ts wings).
  wings:readonly number[]
  // Wall, base and brick finish of school blocks (schoolSites.ts schoolFinishes).
  finishes:ReadonlyMap<number,{wall:number,base:number,brick:boolean}>
  // Named map labels for buildings without a school number (civicLabels).
  labels:ReadonlyMap<number,string>
  // Surveyed stairs and porches (entrances.ts stairs).
  stairs:ReadonlyMap<number,Staircase>
  // Storeys, floor height and tint (profiles.ts profiles).
  profiles:ReadonlyMap<number,[levels:number,rise:number,tint:number]>
  // Custom walls replacing the generated facade (buildings.ts).
  facades:ReadonlyMap<number,FacadeRenderer>
  // Never drawn by the generic renderer or skyline (profiles.ts delegated).
  excluded:readonly number[]
}
