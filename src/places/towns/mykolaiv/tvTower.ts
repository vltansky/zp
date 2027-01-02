import type {Place} from '../../place.ts'
import {tvLattice,tvLatticeFar} from '../tvLattice.ts'

/** 202 m in the 2019 survey; series 3803, built 1957-59. */
const height=202

export const place:Place={name:'mykolaivTvTower',buildings:[[184330767,{
  replace({b,building,elevation,lod}){tvLattice(b,building.p,height,elevation,lod);return true},
  far:tvLatticeFar(height,18.8),
}]]}
