import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {inArea} from '../src/geography.ts'
import {squarePaving,squareFixtures,squarePoint,withAvanhardSquare} from '../src/places/scenery/avanhard.ts'

const {world,city}=packedWorld

test('the two Avanhard rows face paved walks and each lamp or seat has one owner',()=>{
  const once=withAvanhardSquare(city)
  assert.equal(withAvanhardSquare(once),once)
  assert.equal(once.buildings,city.buildings)
  assert.equal(once.roads,city.roads)
  assert.equal(squareFixtures.filter(f=>f.kind==='seat').length,6)
  assert.equal(squareFixtures.filter(f=>f.kind==='lamp').length,6)
  for(const i of [23,24])for(const f of parkWalks(world,world.near(i*128+1,-4940)))
    if(f.kind==='seat')assert.ok(!squarePaving.some(a=>inArea(f.x,f.z,a)),'no inferred seats across the paths')
  for(const f of squareFixtures){
    const {x,z,a}=f
    const c=world.near(x,z)
    assert.equal(parkWalks(world,c).filter(q=>q.x===x&&q.z===z).length,1)
    if(f.kind==='seat'){
      const u=x+2.3*Math.sin(a),v=z+2.3*Math.cos(a)
      assert.ok(c.areas.some(p=>p.type==='pedestrian'&&inArea(u,v,p)))
      assert.ok(!world.wall(u,v,.32))
    }
  }
})

test('the hedge has two transverse crossings and a clear passage to the tram',()=>{
  const hedges=world.city.details!.filter(d=>String(d.id).startsWith('avanhard/'))
  assert.equal(hedges.length,4)
  for(const hedge of hedges)assert.equal(hedge.fenceType,'hedge')
  for(const s of [10,24])for(let d=1;d<=(s===10?49:62);d+=.5)
    assert.ok(!world.wall(...squarePoint(s,d),.37),String([s,d]))
  for(const d of [16,34.5,48.5])for(let s=10;s<=24;s+=.5)
    assert.ok(!world.wall(...squarePoint(s,d),.37),String([s,d]))
})
