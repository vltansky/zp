import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {skylineWalls} from '../src/riverSkyline.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('the historic water tower is mapped once with solid lobes and a free public street',()=>{
  const towers=city.buildings.filter(b=>b.type==='water_tower')
  assert.deepEqual(towers.map(t=>t.id),[1331463300])
  const world=new World(city)
  const tower=world.city.buildings.find(b=>b.id===1331463300)!
  assert.equal(tower.p.length,16)
  assert.equal(world.wall(6030.2,6184.4,.3),true)
  assert.equal(world.wall(6032.3,6192.5,.3),true)
  assert.equal(world.wall(6038,6193.2,.3),false)
  const far=skylineWalls([tower],()=>20)
  assert.ok(Math.max(...far.positions.filter((_,i)=>i%3===1))>35)
})

test('the six public river silhouettes share their planted feet with collision',async()=>{
  const {buildLandmarkObstacles}=await import('../src/landmark-collision.ts')
  const {riverMastSites}=await import('../src/riverMastPlan.ts')
  const blocked=buildLandmarkObstacles(city)
  assert.deepEqual(riverMastSites.map(group=>group.length),[3,3])
  const world=new World(city)
  for(const group of riverMastSites)for(const mast of group){
    assert.equal(mast.feet.length,4)
    assert.equal(blocked(...mast.p,.3),false)
    for(const foot of mast.feet){
      assert.equal(world.wet(...foot),false)
      assert.equal(blocked(...foot,.3),true)
    }
  }
})
