import assert from 'node:assert/strict'
import test from 'node:test'
import {distance,nearest} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'
import {cafe} from '../src/places/scenery/diagonalPlan.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import type {Point} from '../src/types.ts'

test('the Diagonalna stop has five open bays and a single-storey café beside the tram',()=>{
  const {world:w}=packedWorld,b=w.city.buildings.find(b=>b.id===cafe)!
  assert.equal(b.number,'3')
  assert.equal(b.levels,1)
  assert.equal(roofDeck(b,roofTop(w,b)),undefined)
  const {x,z,u,v,solids}=w.approaches.find(a=>a.buildingId===cafe)!
  const at=(s:number,d:number):Point=>[x+s*u-v*d,z+s*v+u*d]
  assert.ok(Math.hypot(x-1616.2,z+633.99)<.15)
  assert.equal(solids.length,6)
  for(let i=-2;i<=2;i++){
    for(let d=.45;d<2.65;d+=.1)assert.ok(!w.wall(...at(i*2.39,d),.32))
    assert.ok(w.wall(...at(i*2.39,0),.32))
  }
  const tracks=w.city.roads.filter(r=>r.type==='tram')
  for(let i=0;i<6;i++){
    const s=(i-2.5)*2.39
    assert.ok(w.wall(...at(s,1.6),.32))
    const p=at(s,1.91)
    for(const {p:line} of tracks)for(let j=1;j<line.length;j++)
      assert.ok(distance(p,nearest(...p,line[j-1],line[j]))>1.87)
  }
  const canopy=at(12.5,1.91+.72)
  for(const {p:line} of tracks)for(let j=1;j<line.length;j++)
    assert.ok(distance(canopy,nearest(...canopy,line[j-1],line[j]))>1.65)
  for(let s=-6;s<6;s+=.08)assert.ok(!w.wall(...at(s,.61),.32))
  assert.ok(w.wall(...at(12,1.65),.32))
  assert.ok(!w.wall(...at(12,2.38),.32))
})
