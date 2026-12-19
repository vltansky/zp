import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,inside} from '../src/geography.ts'
import {institutions,onCampusPaving} from '../src/institutionPlan.ts'
import {sonechkoWalk} from '../src/sonechkoPlan.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(readFileSync('data/city.json','utf8')) as City)
const b=world.city.buildings.find(b=>b.id===469215982)!
const front=institutions.get(b)!.front!

test('the Sonechko stair opens towards the paved court and reserves its rails',()=>{
  const stair=world.approaches.find(a=>a.buildingId===b.id)
  assert.ok(stair?.steps)
  assert.ok(Math.hypot(stair.x-front.door[0],stair.z-front.door[1])<.01)
  const [u,v]=front.normal
  for(const d of [.7,1,1.45,1.8,2.1]){
    const x=stair.x+u*d,z=stair.z+v*d
    assert.ok(!world.wall(x,z,.35))
    assert.ok(world.wall(x-v*1.2,z+u*1.2,.12))
  }
  assert.ok(world.ground(stair.x+u*.7,stair.z+v*.7)>world.height(stair.x+u*.7,stair.z+v*.7)+.25)
})

test('the ground by the photo shelter is paved inside the mapped kindergarten campus',()=>{
  const campus=institutions.get(b)!.campus!
  for(const [x,z] of [[2380,1600],[2384,1596],[2388,1599],[2391,1600]]){
    assert.ok(inside(x,z,campus.p))
    assert.ok(onCampusPaving(x,z))
    assert.ok(!world.wall(x,z,.35))
  }
})

test('the courtyard walk remains paved across turns and clear of the perimeter',()=>{
  const campus=institutions.get(b)!.campus!
  for(let i=1;i<sonechkoWalk.length;i++){
    const [x,z]=sonechkoWalk[i-1],[u,v]=sonechkoWalk[i]
    for(let j=0;j<=20;j++){
      const a=x+(u-x)*j/20,b=z+(v-z)*j/20
      assert.ok(inside(a,b,campus.p)&&onCampusPaving(a,b)&&!world.wall(a,b,.4))
    }
  }
})
