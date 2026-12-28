import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {country,countryGrid,countryShare} from '../src/farGrid.ts'
import {surveyCity} from './surveyCity.ts'

const script=readFileSync('data/far_country.py','utf8')
const number=(name:string)=>Number(script.match(new RegExp('^'+name+' = (\\d+)','m'))![1])

test('the baked images and the shader agree on the same projection',()=>{
  assert.deepEqual(script.match(/^CENTRE = \((\d+), (\d+)\)/m)!.slice(1).map(Number),[...country.centre])
  assert.equal(number('REACH'),country.reach)
  assert.equal(number('KNEE'),country.knee)
  // Undo world() of the script for a few pixel shares.
  for(const share of [.02,.3,.5,.71,.98]){
    const s=(share*2-1)*country.reach/(country.reach+country.knee)
    assert.ok(Math.abs(countryShare(Math.sign(s)*country.knee*Math.abs(s)/(1-Math.abs(s)))-share)<1e-9)
  }
  assert.equal(countryShare(-country.reach),0)
  assert.equal(countryShare(9e5),1)
})

test('the country surrounds the playable map with room to the horizon',()=>{
  const {bounds:[left,top,right,bottom]}=surveyCity
  const [x,z]=country.centre
  // Keep at least 24 km of baked terrain beyond the furthest playable edge.
  for(const d of [left-x,right-x,top-z,bottom-z])assert.ok(country.reach-Math.abs(d)>24000)
})

test('the ring is painted from the back and stays cheap',()=>{
  for(const [n,m,limit] of [[192,96,37000],[96,64,12500]]){
    const {positions,indices}=countryGrid(n,m)
    assert.ok(positions.length/3<65536&&indices.length/3<limit)
    let outer=Infinity
    for(let i=0;i<indices.length;i+=3){
      const r=Math.max(...[0,1,2].map(k=>positions[3*indices[i+k]+1]))
      assert.ok(r<=outer)
      outer=r
    }
    assert.ok(positions[1]>39000&&outer<80)
  }
})
