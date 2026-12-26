import type * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {railGate,railPortals,railSleepers,railStation,railTracks,steamEngine} from './draw.ts'
import type {railRegions} from './plan.ts'

export const railSites:Record<typeof railRegions[number]['id'],(w:World,s:Site,out:T.Group)=>void>={
  'children-railway-tracks':railTracks,'children-railway-sleepers':railSleepers,'children-railway-station':railStation,
  'children-railway-gate':railGate,'children-railway-engine':steamEngine,'children-railway-portals':railPortals}
