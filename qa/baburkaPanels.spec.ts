import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {observations} from '../src/surveyBuildings.ts'
import {surveyCity} from './surveyCity.ts'

test('Baburka nine-storey blocks use the panel finish seen in August 2016 in game and survey',()=>{
  for(const id of [1380354175,6430167,200241784,200241809,200241821,200241827,99860863,200241855,99145189,310983687]){
    const building=surveyCity.buildings.find(b=>b.id===id)
    assert.ok(building,String(id))
    const style=buildingStyle(building),record=observations(id)
    assert.equal(style.levels,9,String(id))
    assert.equal(style.block,'panel',String(id))
    assert.equal(record.wall,style.block,String(id))
    assert.equal(record.captured,'2016-08',String(id))
  }
})
