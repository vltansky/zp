import assert from 'node:assert/strict'
import test from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {shopfronts} from '../src/storefronts.ts'
import {house,pit} from '../src/places/entrances/profspilok.ts'

const {world}=surveyWorld
const building=world.city.buildings.find(b=>b.id===house)!

test('Profspilok 1 keeps the northern apartment above the stair, Baffo beside the dentist',()=>{
  assert.equal(building.number,'1')
  assert.equal(building.levels,5)
  const row=shopfronts.get(building)!.get(building.p[5])!
  const ordered=[...row].sort((a,b)=>b.center-a.center)
  assert.deepEqual(ordered.map(s=>s.name),['Baffo','Стоматологія','Вкусняшка'])
  const [clothes,dentist]=ordered
  assert.ok('retail' in clothes.source&&clothes.source.retail==='clothes')
  assert.ok(clothes.center-clothes.width/2>dentist.center+dentist.width/2)
  assert.ok(clothes.center+clothes.width/2<40-pit.at-pit.width/2)
  assert.equal(world.city.items.find(i=>i.node===4384886151)?.type,'basement')
  assert.ok(!row.some(s=>'node' in s.source&&s.source.node===4384886151))
})

test('the basement is solid and the pavement in front of the rail stays clear',()=>{
  const [x,z]=building.p[4],[a,c]=building.p[5],w=Math.hypot(a-x,c-z)
  const u=(a-x)/w,v=(c-z)/w
  const blocked=(at:number,d:number)=>!!world.wall(x+at*u+d*v,z+at*v-d*u,.32)
  for(const at of [1.3,3.8,6.3]){
    assert.ok(blocked(at,1))
    assert.ok(!blocked(at,2.5))
  }
  for(const at of [13.4,19.35])assert.ok(!blocked(at,1))
})
