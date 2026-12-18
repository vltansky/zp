import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {monuments} from '../src/monumentPlan.ts'

const city=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const blocked=buildLandmarkObstacles(city)
test('Unity Hill adds a level summit without burying the museum entrance',()=>{
  const top=world.ground(-2904,-1219)
  assert.ok(top>63.5&&top<65.5)
  assert.ok(Math.abs(top-world.ground(-2913,-1215))<.28)
  assert.ok(world.ground(-2880,-1167)<54)
})
test('the summit ring is walkable through its centre with solid sides and a separate flagpole',()=>{
  assert.ok(blocked(-2913.21,-1215.48,.32))
  assert.ok(!blocked(-2904.13,-1218.96,.32))
  for(const side of [-1,1])assert.ok(blocked(-2904.13+side*1.92,-1218.96+side*.66,.32))
})
test('Khmelnytsky relief has its own anchor and the spiral trail stays open',()=>{
  assert.ok(monuments.some(m=>m.node===12387074021))
  const road=world.city.roads.find(r=>r.id===502444638)!
  for(let i=1;i<road.p.length;i++){
    const [x,z]=road.p[i-1],end=road.p[i]
    for(let k=0;k<=12;k++){
      const u=x+(end[0]-x)*k/12,v=z+(end[1]-z)*k/12
      assert.ok(!blocked(u,v,.32),String([i,k]))
    }
  }
})

test('the accessible approach climbs without dropping back down the hill at a hairpin',()=>{
  const trail=world.city.roads.find(r=>r.id===502444638)!
  const levels=trail.p.map(p=>world.ground(...p))
  let peak=levels[0]
  for(const h of levels){
    peak=Math.max(peak,h)
    assert.ok(peak-h<.48,'drop '+(peak-h))
  }
  assert.ok(peak-levels[0]>10)
})
