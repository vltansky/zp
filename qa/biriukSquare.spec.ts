import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {sites} from '../src/newYear/plan.ts'
import {clearBiriuk,court,spruces,stone,tree,treeHeight,withBiriuk} from '../src/places/scenery/biriukPlan.ts'
import {surveyWorld} from './surveyWorld.ts'

const {world,city}=surveyWorld
const park=city.areas.find(a=>a.type==='park'&&inArea(4117,-4340,a))!
test('the two Zavodskyi trees stay distinct, and the park tree keeps its summer position in winter',()=>{
  const festive=sites.find(s=>s.id==='biriuk')!
  assert.deepEqual(festive.at,tree)
  assert.equal(festive.h,treeHeight)
  assert.ok(!festive.made&&festive.toys?.count)
  assert.ok(!inArea(...sites.find(s=>s.id==='kichkas')!.at,park))
  for(const [x,z] of [...spruces,tree,stone]){
    assert.ok(inArea(x,z,park)&&clearBiriuk(x,z))
    assert.ok(!world.wall(x,z,.75)&&!world.wet(x,z))
  }
})

test('the memorial faces the palace approach, with paved walks around both beds',()=>{
  const enhanced=withBiriuk(city)
  assert.equal(withBiriuk(enhanced),enhanced)
  assert.equal(withBiriuk({...city,buildings:[]}).areas,city.areas)
  const plaza=world.city.areas.find(a=>a.id===court)!
  assert.ok(!inArea(...stone,plaza))
  assert.ok(!parkWalks(world,world.near(...stone)).some(f=>f.kind==='seat'&&inArea(f.x,f.z,plaza)))
  for(const [x,z] of [stone,tree]){
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36,u=x+5*Math.cos(a),v=z+5*Math.sin(a)
      assert.ok(world.near(u,v).areas.some(r=>r.type==='pedestrian'&&inArea(u,v,r)))
      assert.ok(!world.wall(u,v,.32))
    }
  }
})

test('the play frames use the August 2016 point, before the 2025 move',()=>{
  const games=world.city.details!.filter(d=>d.kind==='playground'&&inArea(...d.p[0],park))
  assert.equal(games.length,1)
  const [play]=games
  assert.ok(inArea(4136.49,-4424.69,{type:'playground',p:play.p}))
  assert.ok(!inArea(4105.6,-4386.4,{type:'playground',p:play.p}))
  assert.equal(play.play?.length,2)
  for(const {x,z} of play.play!)assert.ok(world.wall(x,z,.32))
  assert.ok(!world.wall(4136.5,-4424.7,.32))
})
