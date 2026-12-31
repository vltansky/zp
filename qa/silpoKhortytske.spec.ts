import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest} from '../src/geography.ts'
import {shopDoor,visibleFronts,walls} from '../src/storefronts.ts'
import {centres} from '../src/centrePlan.ts'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld

test('shopping centre plans anchor building signs to the specified wall including the closing edge',()=>{
  for(const [id,[start]] of centres){
    const b=world.city.buildings.find(t=>t.id===id)!
    const wall=walls(b).find(f=>f.a===b.p[start]&&f.end===b.p.at(start-1))
    assert.ok(wall,String(id))
    // Panorama has a separate branded tenant on the return. Its main
    // entrance is custom and the building itself has no chain sign.
    if(id===768655275){
      assert.ok(visibleFronts(b)?.get(b.p[21])?.some(s=>s.name==='Anabel Arto'))
    }else assert.ok(visibleFronts(b)?.get(wall.a)?.some(s=>'id' in s.source&&s.source.id===id),String(id))
  }
})

test('Silpo on Khortytske has one active door facing the parking approach',()=>{
  const b=world.city.buildings.find(t=>t.id===432338037)!
  const fronts=visibleFronts(b)!
  assert.equal(fronts.size,1)
  const shop=fronts.get(b.p[0])![0]
  assert.equal(shop.name,'Сільпо')
  const {a,end,length}=walls(b).find(f=>f.a===b.p[0])!
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  const x=a[0]+u*shopDoor(shop),z=a[1]+v*shopDoor(shop)
  assert.ok((-7040-x)*-v+(2192-z)*u>15)
  const walk=world.city.roads.find(r=>r.id===379558566)!
  assert.ok(walk.p.slice(1).some((p,i)=>distance([x,z],nearest(x,z,walk.p[i],p))<4))
  for(let t=.4;t<=4;t+=.2)assert.ok(!world.wall(x-t*v,z+t*u,.32))
})
