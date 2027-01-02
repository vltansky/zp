import assert from 'node:assert/strict'
import test from 'node:test'
import {due,parse} from '../src/firstPlaces.ts'

test('the first tasks are offered until done, closed or passed over on three visits',()=>{
  assert.equal(due(parse(null)),true)
  assert.equal(due(parse('{"step":1,"shown":2}')),true)
  for(const over of ['{"step":2}','{"step":0,"off":true}','{"step":1,"shown":3}'])assert.equal(due(parse(over)),false,over)
  for(const broken of ['no','null','[]','{"step":9,"shown":"x"}'])assert.deepEqual(parse(broken),{step:0},broken)
})
