import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {isDrive,isRail} from '../src/geography.ts'
import {lanesFor} from '../src/trafficLanes.ts'

const {city,world}=surveyWorld
const way=519961709
test('the market walk links the side street and tram stop without a traffic lane or orphan zebra',()=>{
  const walk=city.roads.find(r=>r.id===way)!
  assert.equal(walk.type,'pedestrian')
  assert.equal(walk.w,5.8)
  assert.equal(walk.name,'вулиця Павла Глазового')
  assert.ok(!isDrive(walk))
  assert.equal(city.items.some(i=>i.node===13369147835),false)
  assert.ok(city.items.some(i=>i.node===13369109959&&i.type==='crossing'))
  const lanes=lanesFor(world.city.roads)
  assert.ok(!lanes.some(l=>l.road.id===way||l.next.some(n=>n.road.id===way)))
  // Through traffic survives on the two approach streets. The motor graph
  // prunes dead ends, including the short drive up to the western gate.
  for(const id of [82377617,82398634])assert.ok(lanes.some(l=>l.road.id===id),String(id))
  for(const id of [519961711,82378148])assert.ok(world.city.roads.some(r=>r.id===id&&isDrive(r)),String(id))
  for(const id of [82379376,82379502])assert.ok(world.city.roads.some(r=>r.id===id&&isRail(r)))
  for(let i=1;i<walk.p.length;i++){
    const [a,b]=walk.p[i-1],[x,z]=walk.p[i]
    for(let j=0;j<=100;j++)assert.ok(!world.wall(a+(x-a)*j/100,b+(z-b)*j/100,.32))
  }
})
