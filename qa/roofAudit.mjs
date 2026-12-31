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
// #384 makes unnumbered houses eligible for domesticRoof. These 18
// skewed plans fail the ridge or eave bounds even with zero overhang.
const unnumbered=[
  191700449,655307718,655307721,788493440,881569331,961990083,
  963438664,1137526810,1137526813,1137526819,1137526823,1137526825,
  1230270394,1230270395,1496127377,1496127378,1496127379,1597702187
]
for(const id of unnumbered){
  const house=buildings.find(b=>b.id===id)
  assert.ok(house&&!house.number&&['house','detached'].includes(house.type),String(id))
  for(const lod of [0,1]){
    const group=buildBuildings([house],world.height,lod,world.doors)
    assert.deepEqual(group.userData.flatRoofFallbacks,[id])
    group.traverse(m=>m.geometry?.dispose())
  }
}
assert.deepEqual(ids,[
  ...unnumbered,
  -475839950,82509687,115537714,164446964,164446981,164447266,
  164447284,164673065,164673192,164681406,164791446,289022444,
  346370683,363098471,379706477,380077202,481431602,481431603,
  481431606,505772951,505772956,505772958,505772969,688046221,
  688046227,782673613,791107322,791107337,878948837,878948838,
  881569345,906666982,907061771,991944988,998414456,1021420979,
  1057597521,1137530079,1162062587,1195098151,1204116662,1227376876,
  1230266910,1230267557,1230274792,1241956744,1276119891,1276119894,
  1278768564,1304864273,1323013095,1356978000,1358418091,1441597776,
  1463895304,1481320615,1550345027,1553492532,1553697816,1585450813
].sort((a,b)=>a-b))
