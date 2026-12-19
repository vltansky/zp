import {size} from './grid.ts'
import type {Point} from './types.ts'

// The July 2013 and August 2017 imagery fixes the canopy bands around the
// open yards. Stems, heights, diameters and species within those bands are estimates.
export const metalYards10swTrees:ReadonlyArray<{p:Point;height:number;diameter:number;form:number}>=[
  {p:[-557,-924],height:13.2,diameter:8.5,form:0},
  {p:[-553,-918],height:10.6,diameter:6.6,form:1},
  {p:[-552,-893],height:12.5,diameter:8,form:0},
  {p:[-552,-867],height:14.1,diameter:8.7,form:0},
  {p:[-535,-854],height:13.6,diameter:7.7,form:1},
  {p:[-548,-822],height:10.3,diameter:6.4,form:0},
  {p:[-598,-781],height:11.8,diameter:7.5,form:1},
  {p:[-637,-777],height:15.1,diameter:9.4,form:0},
  {p:[-659,-762],height:13.9,diameter:8.6,form:0},
]

export const metalYards10swAnchor=430218954

export function metalYards10swTreesAt({i,j}:{i:number;j:number}){
  if(i< -6||i> -5||j< -8||j> -6)return []
  return metalYards10swTrees.filter(({p:[x,z]})=>Math.floor(x/size)===i&&Math.floor(z/size)===j)
}
