import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {distance,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {cabins,entry,gate,groveClear,grovePlanting,hasGrove,hub,period,radius,ride,rows,wheel,wing} from '../src/places/scenery/dubovyiPlan.ts'

const {world,city}=packedWorld
const blocked=buildLandmarkObstacles(city)

test('both rows of the old Dubovyi Hai gate stand astride the Hliserna walk',()=>{
  assert.ok(hasGrove(city))
  const path=city.roads.find(r=>r.id===109157484)!
  assert.ok(distance(gate,nearest(...gate,path.p.at(-2)!,path.p.at(-1)!))<.2)
  for(const row of rows)for(const side of [-1,1])for(const [x,z] of wing){
    const p=entry(x*side,z+row)
    assert.ok(blocked(...p,.32))
    assert.ok(groveClear(...p))
  }
  for(let d=-21;d<40;d+=.5){
    const p=entry(0,d)
    assert.ok(!blocked(...p,1.05)&&!world.wall(...p,1.05),String(p))
  }
})

test('the wheel is on OSM node 8450319906, away from the old inferred shed and paths',()=>{
  assert.ok(distance(wheel,[4187.92,4962.5])<.2)
  assert.ok(!world.wall(4175.55,4918.55,.35)&&!blocked(4175.55,4918.55,.35))
  for(const x of [-4.87,0,4.87])for(const z of [-2.72,0,2.72]){
    const p=ride(x,z)
    assert.ok(blocked(...p,.35)&&groveClear(...p))
  }
  for(const id of [56227432,910103841]){
    const path=city.roads.find(r=>r.id===id)!
    for(let i=1;i<path.p.length;i++){
      const [x,z]=path.p[i-1],[a,b]=path.p[i]
      const steps=Math.ceil(Math.hypot(a-x,b-z))
      for(let k=0;k<=steps;k++)assert.ok(!blocked(x+(a-x)*k/steps,z+(b-z)*k/steps,.4),String(id))
    }
  }
})

test('riding height, slow rotation and spacing leave upright baskets above the deck',()=>{
  assert.ok(Math.abs(hub+radius-28)<.2)
  assert.ok(period>=180)
  assert.ok(hub-radius-2.135>.57)
  assert.ok(2*radius*Math.sin(Math.PI/cabins)>Math.hypot(2,2.14))
})

test('the added crowns shade both walks without growing through paving or walls',()=>{
  let approach=0,south=0
  for(const [id,points] of grovePlanting){
    const cell=world.cells.get(id)!
    for(const f of parkWalks(world,cell)){
      if(!f.grove||!points.some(([x,z])=>x===f.x&&z===f.z))continue
      assert.ok(!groveClear(f.x,f.z)&&!world.wall(f.x,f.z,1)&&!world.wet(f.x,f.z))
      if(f.z<4500)approach++
      else south++
    }
  }
  assert.ok(approach>=8&&south>=8,JSON.stringify({approach,south}))
})
