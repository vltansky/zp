import assert from 'node:assert/strict'
import {world,buildBuildings} from './passageGeometry.mjs'

// Use the actual skyline pipeline (including overrides), in small chunks
// so the entire city's meshes never coexist in memory.
const {buildings}=world.city
const ids=[]
for(let i=0;i<buildings.length;i+=48){
  const group=buildBuildings(buildings.slice(i,i+48),world.height,2,world.doors)
  ids.push(...group.userData.flatRoofFallbacks??[])
  group.traverse(m=>m.geometry?.dispose())
}
ids.sort((a,b)=>a-b)
console.log({buildings:buildings.length,flatFallbacks:ids.length,ids})
// Review additions and removals against docs/places/roof-geometry.md.
assert.deepEqual(ids,[
  82509687,115537714,164446964,164446981,164447266,164447284,
  164673065,164673192,164681406,164791446,289022444,346370683,
  363098471,655227809,791107322,791107337,878948837,878948838,
  881569345,991944988,1021420979,1057597521,1137530079,1162062587,
  1195098151,1227376876,1241956744,1276119891,1276119894,1278768564,
  1356978000,1358418091,1441597776,1463895304,1481320615,1550345027,
  1585450813
])
