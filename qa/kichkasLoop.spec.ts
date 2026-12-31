import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {parkTreeForm,parkWalks} from '../src/parkWalks.ts'
import {Species} from '../src/treeSurvey.ts'
import {firs,loopWire,mast} from '../src/places/scenery/kichkasLoop.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const blocked=buildLandmarkObstacles(world.city)

test('the Kichkas pole supports all sides of the live turn without blocking the tram',()=>{
  const anchors=loopWire(world.city)
  assert.ok(anchors.length>=12)
  assert.ok(blocked(...mast,.32))
  assert.ok(!blocked(mast[0]+1,mast[1],.32))
  // There is no chord across the exit to the street. Follow the curved
  // rail from the western approach to the eastern turnout instead.
  const path=world.city.roads.find(r=>r.id===82379376)!.p
  const from=path.findIndex(([x,z])=>Math.hypot(x-2760.26,z+4872.26)<1)
  const to=path.findIndex(([x,z])=>Math.hypot(x-2812.33,z+4849.66)<1)
  assert.ok(from>=0&&to>from)
  for(const p of path.slice(from,to+1))assert.ok(anchors.some(q=>distance(p,q)<6))
  for(const p of anchors){
    assert.ok(world.near(...p).edges.some(e=>e.r.id===82379376&&e.r.tramPower==='contact_line'&&
      distance(p,nearest(...p,e.a,e.b))<.001))
    assert.ok(!blocked(...p,1.25))
  }
})

test('fir clusters stay below the wire and inside the loop, clear of the pavement',()=>{
  for(const [x,z,h] of firs){
    const cell=world.near(x,z)
    const fixture=parkWalks(world,cell).find(f=>f.x===x&&f.z===z)
    assert.ok(fixture)
    const [height,kind]=parkTreeForm(fixture)
    assert.equal(kind,Species.fir)
    assert.equal(height,h)
    assert.ok(height<6.2)
    assert.ok(!blocked(x,z,h*.32)&&!world.wall(x,z,h*.32))
    for(const e of cell.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+h*.32)
  }
})
