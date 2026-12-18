import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cellarLight,leaders,outlet} from '../src/plinthPlan.ts'

test('a re-entrant corner keeps only the first leader after the turn',()=>{
  assert.deepEqual(leaders(36.3,false),[.38,36.3-.38])
  assert.deepEqual(leaders(22.8,true),[.38])
  assert.deepEqual(leaders(.7,false),[])
})

test('the shoe follows the higher ground at the lip and wall, not the house datum',()=>{
  for(const grade of [58,59.4,60,61.27]){
    const shoe=outlet(grade,grade+.09,73)
    assert.ok(shoe)
    assert.ok(shoe>grade+.24&&shoe<grade+.39)
    assert.equal(shoe,outlet(grade+.09,grade,73))
  }
  assert.equal(outlet(61,61.7,62),undefined)
})

test('keep daylight at both jambs on a slope and leave a dry sill above the high end',()=>{
  const light=cellarLight(66.36,66.55,68,3.4,false)
  assert.ok(light)
  assert.ok(light.bottom>=66.55+.18)
  assert.ok(light.bottom+light.height<67.86)
  assert.deepEqual(light,cellarLight(66.55,66.36,68,3.4,false))
  assert.equal(cellarLight(66.8,67.26,68,3.4,false),undefined)
  assert.equal(cellarLight(66.4,66.4,68,1.8,false),undefined)
  assert.equal(cellarLight(66.4,66.4,68,3.4,false,67.26),undefined)
  const large=cellarLight(66.4,66.4,68,3.4,true)
  assert.ok(large&&large.width>light.width&&large.height>light.height)
})

test('a steep block cannot lift an inferred basement several storeys above the street',()=>{
  assert.equal(cellarLight(48,48.1,60,3.4,false),undefined)
  const exposed=cellarLight(58.1,58.19,60.6,3.4,false)
  assert.ok(exposed&&exposed.bottom<59.1&&exposed.bottom>58.32)
  assert.equal(cellarLight(58,59.2,60,3.4,false),undefined)
})
