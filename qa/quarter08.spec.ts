import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,distance} from '../src/geography.ts'
import {institutions} from '../src/institutionPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the pre-clinic scene keeps the historic volume and suppresses the 2025 entrance',()=>{
  const source=city.buildings.find(b=>b.id===529064384)!
  const period=world.city.buildings.find(b=>b.id===source.id)!
  assert.deepEqual(period.p,source.p)
  assert.equal(period.levels,source.levels)
  assert.deepEqual(source.entrances,[[-682.14,-896.17]])
  assert.ok(!period.entrances?.length)
  assert.ok(!period.name&&!period.amenity&&!institutions.has(period))
  assert.ok(!world.approaches.some(a=>a.buildingId===source.id))
})

test('the porch seen at Fanatska 21 joins the courtyard on three walkable steps',()=>{
  const b=world.city.buildings.find(b=>b.id===163557389)!
  assert.equal(b.material,'brick')
  const porch=world.approaches.find(a=>a.buildingId===b.id)
  assert.equal(porch?.steps?.count,3)
  assert.ok(porch)
  const at=(d:number):Point=>[porch.x-porch.v*d,porch.z+porch.u*d]
  const door=world.doors.get(b)?.find(d=>distance(d.p,[porch.x,porch.z])<.02)
  assert.ok(door?.to)
  assert.ok(!world.wall(...at(1.3),.4)&&world.wall(...at(1.3),.88))
  for(let d=.68;d<3;d+=.08)
    assert.ok(Math.abs(world.ground(...at(d))-world.ground(...at(d+.08)))<.20,`continuous flight at ${d}`)
})

test('the fitted six footway runs avoid all buildings and stop at the shared service network',()=>{
  const paths=world.city.roads.filter(r=>r.id<=-80500&&r.id>=-80505)
  assert.equal(paths.length,6)
  for(const {p,id} of paths){
    for(let i=1;i<p.length;i++)for(let j=0;j<=20;j++){
      const t=j/20,a=p[i-1],b=p[i]
      assert.ok(!world.wall(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),.4),`clear walk ${id}/${i}/${j}`)
    }
  }
  for(const id of [529064377,529064378,529064382,529064385,113812697]){
    assert.deepEqual(world.city.roads.find(r=>r.id===id),city.roads.find(r=>r.id===id))
  }
})
