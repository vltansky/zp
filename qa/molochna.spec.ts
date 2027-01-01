import test from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'
import {surveyWorld} from './surveyWorld.ts'

const {city,world}=surveyWorld
const homes=[379668146,379668150,379666341,379666333,
  379663785,379663753,379706422,379706296,379706416,379706292,379706491,379706216,
  379663812,379663749,379663777,379706235,379706464,379706408]

test('the paired garden plots on Molochna keep their original roofs, addresses and street clearance',()=>{
  for(const id of homes){
    const raw=city.buildings.find(b=>b.id===id)!
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(b.p,raw.p)
    assert.equal(b.number,raw.number)
    assert.equal(b.type,'house')
    assert.equal(b.levels,undefined)
    assert.equal(buildingStyle(b).levels,1,String(id))
    assert.equal(buildingStyle(b).compact,id!==379706408)
  }
  for(const id of [379666328,379668155,379668161,379663704,379706394,379706345,379706365,379706371,386800953]){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(b.type,city.buildings.find(r=>r.id===id)!.type,String(id))
  }
  const road=world.city.roads.find(r=>r.id===28655212)!
  for(let x=9930;x<=10118;x++){
    const i=road.p.findIndex(p=>p[0]>=x)
    const [a,b]=road.p[i-1],[c,d]=road.p[i]
    const z=b+(x-a)*(d-b)/(c-a)
    assert.ok(!world.wall(x,z,1.5))
  }
})

test('a later survey takes priority over the Molochna estimate',()=>{
  const b=city.buildings.find(o=>o.id===379706408)!
  const buildings=[{...b,levels:2},{...b,height:7},{...b,guess:2},{...b,type:'retail'},{...b,shop:'bakery'}]
  const result=withSingleStoreyServices({...city,buildings}).buildings
  assert.equal(result[0].levels,2)
  assert.equal(result[1].height,7)
  assert.equal(result[2].guess,2)
  assert.equal(result[3],buildings[3])
  assert.equal(result[4],buildings[4])
})
