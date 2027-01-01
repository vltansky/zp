import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {withSingleStoreyServices} from '../src/places/scenery/singleStoreyServices.ts'

test('Elektrychna 8 uses a compact home estimate only for the disputed six storeys',()=>{
  const {city,world}=surveyWorld
  const original=city.buildings.find(b=>b.id===1551608612)!
  const house=world.city.buildings.find(b=>b.id===original.id)!
  assert.equal(house.number,'8')
  assert.deepEqual(house.p,original.p)
  assert.equal(buildingStyle(house).compact,true)
  assert.equal(buildingStyle(house).levels,1)
  assert.ok(world.wall(6092,-1628,.32))
  assert.ok(!world.wall(6091,-1639,.32))
  const keep=[house,{...original,levels:2},{...original,height:18},{...original,type:'apartments'},
    city.buildings.find(b=>b.id===1276119894)!]
  const result=withSingleStoreyServices({...city,buildings:keep})
  keep.forEach((b,i)=>assert.equal(result.buildings[i],b))
})
