import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {distance,inside,nearest,World} from '../src/geography.ts'
import {entranceSeats} from '../src/entranceSeats.ts'
import {court179,court179Shrubs,metalurhiv22Apron,metalurhiv22Beds,metalurhiv22Door,metalurhiv22FarTrees} from '../src/gagarinYardsSector10Plan.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)

test('Sobornyi 179 retains a green island in the documented clearing beside its existing outbuilding',()=>{
  const [clearing,island]=court179
  const outbuilding=city.buildings.find(b=>b.id===163559986)!
  assert.ok(inside(-536.6,-902.2,clearing))
  assert.ok(inside(-545.6,-903.6,island))
  assert.ok(island.every(p=>inside(...p,clearing)))
  assert.ok(court179Shrubs.every(([x,z])=>inside(x,z,island)))
  assert.ok(!clearing.some(p=>inside(...p,outbuilding.p)))
  assert.ok(world.wall(-522,-893,.32))
  assert.ok(!world.wall(-536.6,-902.2,.32))
})

test('the three photographed planters flank the first door and clear its approach and the mapped lane',()=>{
  const b=world.city.buildings.find(b=>b.id===163559983)!
  const first=world.walkPlans.get(b)?.[0]
  assert.ok(first?.to)
  assert.ok(distance(first.p,metalurhiv22Door)<.025)
  assert.ok(!entranceSeats(world,world.near(...first.p)).some(seat=>seat.door===first.p))
  assert.equal(metalurhiv22Beds.length,3)
  for(const {p,r} of metalurhiv22Beds){
    assert.ok(metalurhiv22Apron(...p))
    assert.ok(!world.wall(...p,r))
    assert.ok(distance(p,nearest(...p,first.p,first.to))>r+.85)
    for(const e of world.near(...p).edges)
      assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+r)
  }
  assert.ok(!world.near(...first.p).solids.some(d=>d.fenceType==='garden'&&d.p.some(p=>metalurhiv22Apron(...p))))
})

test('inferred trunks across from Metalurhiv 22 have one cell owner and clear the lane',()=>{
  const trees=metalurhiv22FarTrees({i:-5,j:-7})
  assert.equal(trees.length,2)
  for(const {p:[x,z],height} of trees){
    const cell=world.near(x,z)
    assert.equal(cell.i,-5)
    assert.equal(cell.j,-7)
    assert.ok(!world.wall(x,z,.45))
    assert.ok(!metalurhiv22Apron(x,z))
    for(const e of cell.edges)
      assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+height*.014+1)
    for(const approach of cell.walks){
      if(approach.to)assert.ok(distance([x,z],nearest(x,z,approach.p,approach.to))>1.2)
    }
  }
  assert.deepEqual(metalurhiv22FarTrees({i:-5,j:-8}),[])
})
