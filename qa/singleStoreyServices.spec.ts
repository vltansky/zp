import assert from 'node:assert/strict'
import test from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {inside} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('the two 2016 pharmacy sites keep their one-storey wings and neighbouring nine-storey blocks',()=>{
  for(const [id,tenant,flats,walk,drive] of [
    [390550163,4340164789,[113194808,390550166],[5169,6994],[5172.32,6998.49]],
    [200241838,4297577603,[200241833,200241897],[-5773,3354],[-5823.88,3376.9]]
  ] as const){
    const raw=surveyWorld.city.buildings.find(b=>b.id===id)!
    const pin=surveyWorld.city.items.find(i=>i.node===tenant)!
    assert.ok(inside(...pin.p,raw.p))
    for(const {world} of [surveyWorld,packedWorld]){
      const find=(way:number)=>world.city.buildings.find(b=>b.id===way)!
      const shop=find(id),style=buildingStyle(shop)
      assert.deepEqual(shop.p,raw.p)
      assert.equal(style.levels,1)
      assert.ok(style.flat&&style.rise>4&&style.rise<6)
      for(const way of flats)assert.equal(buildingStyle(find(way)).levels,9)
      assert.ok(world.wall(...pin.p,.3))
      assert.ok(!world.wall(...walk,.35))
      assert.ok(!world.wall(...drive,1))
    }
  }
})

test('Baburka keeps the six verified low roofs and their original approaches',()=>{
  for(const [id,wall,approach] of [
    [430049873,[-5889,2980],[-5895,2978]],
    [200241956,[-5970,3130],[-5975,3127]],
    [434876752,[-4183,4474],[-4187,4469]],
    [200241860,[-5303,3517],[-5308,3514]],
    [310983661,[-6306,2933],[-6312,2933]],
    [99999769,[-5126,4488],[-5128,4482]]
  ] as const){
    const original=surveyWorld.city.buildings.find(b=>b.id===id)!
    for(const {world} of [surveyWorld,packedWorld]){
      const b=world.city.buildings.find(b=>b.id===id)!
      assert.deepEqual(b.p,original.p)
      const style=buildingStyle(b)
      assert.equal(style.levels,1,String(id))
      assert.ok(style.flat&&style.rise>=4.5&&style.rise<=6)
      assert.ok(world.wall(...wall,.32))
      assert.ok(!world.wall(...approach,1.05))
    }
  }
})
