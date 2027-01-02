import type {Place} from '../../place.ts'
import {tvLattice,tvLatticeFar} from '../tvLattice.ts'

/** 208 m in the lower of two published totals; an all-metal mast of 1981. */
const height=208

export const place:Place={name:'mariupolTvTower',buildings:[[308916649,{
  replace({b,building,elevation,lod}){tvLattice(b,building.p,height,elevation,lod);return true},
  far:tvLatticeFar(height,25.5),
}]]}
