import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {SkippingStone,stoneTarget} from '../src/skippingStone.ts'

const {world}=packedWorld
function beach(){
  const p=new Player(world)
  p.x=-195;p.z=1763;p.y=world.ground(p.x,p.z);p.yaw=220*Math.PI/180
  return p
}

test('skip out across the Dnipro, losing range on each bounce',()=>{
  for(const hz of [10,60,144]){
    const p=beach(),stone=new SkippingStone(),hits:number[]=[]
    assert.ok(stone.throw(p))
    assert.ok(!stone.throw(p))
    p.yaw+=Math.PI
    for(let i=0;i<4*hz&&stone.airborne;i++)stone.step(world,1/hz,(x,y,z)=>{
      assert.equal(y,world.height(x,z))
      assert.ok(world.wet(x,z,y))
      hits.push(Math.hypot(x-p.x,z-p.z))
    })
    assert.equal(stone.airborne,false)
    assert.equal(hits.length,5)
    assert.ok(Math.abs(hits[0]-8)<.15)
    for(let i=2;i<hits.length;i++)assert.ok(hits[i]-hits[i-1]<hits[i-1]-hits[i-2])
  }
})

test('only offer a throw on foot facing open water',()=>{
  const p=beach()
  assert.ok(stoneTarget(p))
  p.drive=true
  assert.ok(!stoneTarget(p))
  p.drive=false;p.yaw+=Math.PI
  assert.ok(!stoneTarget(p))
})
