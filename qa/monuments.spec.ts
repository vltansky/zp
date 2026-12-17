import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {monuments} from '../src/monumentPlan.ts'
import {World} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'

const city=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const blocked=buildLandmarkObstacles(city)
test('Pedestals stop walkers and vehicles but leave space around the sculpture',()=>{
  for(const [x,z] of [[-465.94,-862.21],[577.91,1846.13],[19.28,454.73],[-68.07,-646.51],[141.38,-1609.36],[2198.21,1380.18],[5288.4,3562.74]]){
    for(const r of [.32,.95]){
      assert.ok(blocked(x,z,r),String([x,z,r]))
      assert.ok(!blocked(x,z+5,r),String([x,z+5,r]))
    }
  }
})

test('Monuments have unique OSM anchors and dry ground clear of buildings',()=>{
  const world=new World(city)
  assert.equal(new Set(monuments.map(m=>m.node)).size,monuments.length)
  for(const {node,p,depth,form} of monuments){
    if(form!=='egg')assert.ok(world.city.items.some(i=>i.type==='monument'&&i.p[0]===p[0]&&i.p[1]===p[1]),String(node))
    assert.ok(!world.wet(...p)&&!world.wall(...p,depth/2),String(node))
    assert.ok(blocked(...p,.32),String(node))
  }
})
