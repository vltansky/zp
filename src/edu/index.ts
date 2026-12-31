import {baburka} from './baburka.ts'
import {pisky} from './pisky.ts'
import {borodynskyi} from './borodynskyi.ts'
import {universityQuarter} from './universityQuarter.ts'
import {mayakovskyCluster} from './mayakovskyCluster.ts'
import {krytyCluster} from './krytyCluster.ts'
import {sotsmistoRightBank} from './sotsmistoRightBank.ts'
import {oldTown} from './oldTown.ts'
import {osnova} from './osnovaPlan.ts'
import {eastSouth} from './eastSouth.ts'
import type {EduWorkstream,FacadeRenderer} from './types.ts'

// Educational institutions detailed by independent workstreams. Shared
// registries read only these merged views, so a workstream edits its own file.
export const workstreams:readonly EduWorkstream[]=[universityQuarter,mayakovskyCluster,krytyCluster,sotsmistoRightBank,oldTown,eastSouth,osnova,baburka,borodynskyi,pisky]

const merged=<V>(pick:(w:EduWorkstream)=>ReadonlyMap<number,V>)=>new Map(workstreams.flatMap(w=>[...pick(w)]))

export const eduSchoolNumbers=merged(w=>w.schoolNumbers)
export const eduWings=new Set(workstreams.flatMap(w=>w.wings))
export const eduFinishes=merged(w=>w.finishes)
export const eduLabels=merged(w=>w.labels)
export const eduStairs=merged(w=>w.stairs)
export const eduProfiles=merged(w=>w.profiles)
export const eduExcluded=new Set(workstreams.flatMap(w=>w.excluded))
const facades=merged<FacadeRenderer>(w=>w.facades)
// Custom facades and hidden footprints are never the generic archetype either.
export const eduBespoke=new Set([...workstreams.flatMap(w=>w.bespoke),...facades.keys(),...eduExcluded])

// Called once per footprint from buildBuildings, after prospectBuilding.
export function eduFacade(...args:Parameters<FacadeRenderer>){
  const render=facades.get(args[1].id)
  render?.(...args)
  return !!render
}
