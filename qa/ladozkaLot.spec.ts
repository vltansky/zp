import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/geography.ts'
import {visibleFronts} from '../src/storefronts.ts'
import {surveyWorld} from './surveyWorld.ts'
import {packedWorld} from './packedWorld.ts'

for(const {city,world} of [surveyWorld,packedWorld]){
  const kind=world===surveyWorld.world?'survey':'packed'
  test('Ladozka 18 has open concrete at the site of both 2020 shops, '+kind,()=>{
    const lot=world.city.areas.filter(a=>a.id===-909386605)
    assert.equal(lot.length,1)
    assert.equal(lot[0].surface,'concrete')
    for(const id of [909386605,909386606]){
      assert.ok(city.buildings.some(b=>b.id===id))
      assert.ok(!world.city.buildings.some(b=>b.id===id))
    }
    for(const node of [8875348700,8875348701,8875348702,8875348703]){
      assert.ok(!world.city.items.some(i=>i.node===node))
      const shop=city.items.find(i=>i.node===node)!
      assert.ok(inside(...shop.p,lot[0].p))
      assert.ok(!world.wall(...shop.p,.35))
    }
    assert.ok(!world.city.areas.some(a=>a.type==='grass'&&inside(-2903,-4043,a.p)))
    for(const [x,z] of [[-2868,-4033],[-2898,-4057],[-2917,-4042],[-2888,-4033]]){
      assert.ok(inside(x,z,lot[0].p))
      assert.ok(!world.wall(x,z,1))
    }
  })
  test('the adjacent Eva, apartment walls and service road retain their footprints, '+kind,()=>{
    for(const id of [310983652,310983653,154151526,154151530]){
      const b=world.city.buildings.find(b=>b.id===id)!
      assert.deepEqual(b.p,city.buildings.find(r=>r.id===id)!.p)
      if(id===310983653)assert.deepEqual([...visibleFronts(b)!.values()].flat().map(s=>s.name),['Eva'])
    }
    const drive=world.city.roads.find(r=>r.id===261411237)!
    assert.deepEqual(drive.p,city.roads.find(r=>r.id===261411237)!.p)
    for(const q of drive.p)assert.ok(!world.wall(...q,1))
  })
}
