import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {Point} from '../src/types.ts'

const city=JSON.parse(readFileSync('data/city.json','utf8'))
const hit=buildLandmarkObstacles(city)
test('Festival basin has four solid corners and a free outside walk',()=>{
  const at=(u:number,v:number):Point=>[2128.81+.777*u-.629*v,1343.76+.629*u+.777*v]
  for(const side of [-1,1])for(const end of [-1,1]){
    assert.ok(hit(...at(side*12,end*12),.3))
    assert.ok(!hit(...at(side*16,end*12),.3))
  }
})
test('Trade Unions garden keeps its inner walk and four radial entrances',()=>{
  assert.ok(hit(2450,939,.3))
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.1
    assert.ok(!hit(2450+10*Math.cos(a),939+10*Math.sin(a),.3))
    assert.ok(!hit(2450+13*Math.cos(a),939+13*Math.sin(a),.3))
    assert.ok(hit(2450+13*Math.cos(a+.7),939+13*Math.sin(a+.7),.3))
  }
})

test('Festival plumes return to the pool, including the four island rings',async()=>{
  const {festivalJets}=await import('../src/sprayPlan.ts')
  const jets=festivalJets()
  assert.equal(jets.filter(j=>Math.abs(j.x)>3&&Math.abs(j.z)>3).length,64)
  assert.ok(jets.some(j=>j.crest>3))
  for(const j of jets){
    assert.ok(j.height>=0&&j.crest>j.height)
    assert.ok(Math.max(Math.abs(j.x+j.dx),Math.abs(j.z+j.dz))<13)
  }
})
