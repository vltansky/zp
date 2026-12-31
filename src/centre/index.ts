import type * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {tarasovaHrusha} from '../places/scenery/tarasovaHrusha.ts'
import {trolleyPark} from '../places/scenery/trolleyPark.ts'
import {emptyFountain,flags,parkCross} from './festival.ts'
import {flowers,weekend} from './markets.ts'
import {courtBars,peacocks} from './notes.ts'
import type {centreRegions} from './plan.ts'
import {vernissage} from './vernissage.ts'
import {busStation,navigator,ruins} from './works.ts'

type Draw=(w:World,s:Site,out:T.Group)=>void
export const centreSites:Record<typeof centreRegions[number]['id'],Draw>={
  'festival-dry-fountain':emptyFountain,'festival-flagpoles':flags,'christ-saviour-cross':parkCross,
  'flower-market':flowers,'weekend-market':weekend,vernissage,
  'tarasova-hrusha':tarasovaHrusha,
  'trolley-park':trolleyPark,navigator,'bus-station':busStation,'budivelnyk-ruins':ruins,'myru-bars':courtBars,peacocks}
