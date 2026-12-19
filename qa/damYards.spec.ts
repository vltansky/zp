import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {entrances} from '../src/entrances.ts'
import * as damYards from '../src/damYardsPlan.ts'
import type {Building,Point} from '../src/types.ts'

const {buildings}=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')) as {buildings:Building[]}

test('the two courtyard annexes flank the existing stepped entrance',()=>{
  const [porch]=entrances(buildings.filter(b=>b.id===162960849),()=>50)
  assert.ok(porch,'the drawn entrance needs a physical approach')
  const at=(u:number,d:number):Point=>[porch.x+porch.u*u-porch.v*d,porch.z+porch.v*u+porch.u*d]
  for(const u of [-3,3]){
    assert.ok(porch.blocked(...at(u,.7),.3))
    assert.ok(!porch.blocked(...at(u,2),.3))
  }
  for(const d of [.4,.92,1.26,1.65])assert.ok(!porch.blocked(...at(0,d),.3))
  assert.ok(porch.blocked(...at(0,.4),.9))
  for(const [d,h] of [[.4,50.42],[.92,50.27],[1.26,50.12],[1.65,50]]){
    assert.ok(Math.abs(porch.ground(...at(0,d),50)-h)<.001)
  }
})


test('archived wall fixtures stay in solid piers and clear the entrance and balconies',()=>{
  const wall=buildings.find(b=>b.id===damYards.damYardsWing)!
  const [a,b]=wall.p.slice(damYards.damYardsEntryEdge,damYards.damYardsEntryEdge+2)
  const length=Math.hypot(b[0]-a[0],b[1]-a[1])
  assert.equal(typeof damYards.damYardsServices,'function')
  const plan=damYards.damYardsServices(length)
  const bays=Math.floor(length/3.44),span=length/bays
  const door=damYards.damYardsStair(length).center*length
  const fixtures=[plan.duct,...plan.drains,...plan.condensers,plan.ladder]
  assert.equal(plan.drains.length,2)
  assert.ok(plan.condensers.length>=3)
  for(const {u,width} of fixtures){
    assert.ok(u-width/2>0&&u+width/2<length)
    assert.ok(Math.abs(u-door)>1.41+width/2,'the portal surround needs a clear reveal')
    for(let i=0;i<bays;i++){
      const opening=i%4===1?1.50:.94
      assert.ok(Math.abs(u-(i+.5)*span)>opening+width/2,'a wall fixture overlaps an opening')
    }
  }
  for(const [i,unit] of plan.condensers.entries()){
    for(const other of plan.condensers.slice(i+1)){
      assert.ok(Math.abs(unit.u-other.u)>.81||Math.abs(unit.height-other.height)>.69)
    }
  }
})

test('the archival oculi belong to the upper centre of the long rear wall of 232',()=>{
  const building=buildings.find(b=>b.id===163552839)!
  const [a,b]=building.p.slice(5,7)
  const width=Math.hypot(b[0]-a[0],b[1]-a[1])
  assert.equal(typeof damYards.damYards232Rear,'function')
  assert.equal(damYards.damYards232Rear(building.id,11,width),undefined)
  assert.equal(damYards.damYards232Rear(162960849,5,width),undefined)
  const rear=damYards.damYards232Rear(building.id,5,width)
  assert.ok(rear)
  assert.equal(rear.oculi.length,2)
  assert.equal(rear.windows.length,2)
  assert.ok(Math.abs(rear.oculi[0]+rear.oculi[1]-width)<.001)
  assert.ok(Math.abs(rear.windows[0]+rear.windows[1]-width)<.001)
  assert.ok(rear.oculi[0]<rear.windows[0]&&rear.oculi[1]>rear.windows[1])
  assert.ok(rear.replaces(rear.oculi[0])&&rear.replaces(rear.windows[1]))
  assert.ok(!rear.replaces(width*.1)&&!rear.replaces(width*.9))
})


test('the rear attic finish terminates above the lower storeys',()=>{
  const rear=damYards.damYards232Rear(163552839,5,71.34)!
  assert.equal(rear.base(20,3.51),20-3.51)
  assert.equal(rear.base(32,3.18),32-3.18)
})
