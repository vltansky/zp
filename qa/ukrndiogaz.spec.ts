import assert from 'node:assert/strict'
import test from 'node:test'
import {institute,stair} from '../src/places/entrances/ukrndiogaz.ts'
import type {Point} from '../src/types.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'

test('the institute entrance connects to the highway pavement between two planted beds',()=>{
  const {world:w}=packedWorld,entry=w.approaches.find(a=>a.buildingId===institute)!
  assert.equal(w.city.buildings.find(b=>b.id===institute)!.name,'НДІОГаз')
  const {x,z,u,v}=entry
  assert.ok(Math.hypot(x-260.84,z+1658.05)<.2)
  const b=w.city.buildings.find(b=>b.id===institute)!,top=roofTop(w,b)
  assert.ok(Math.abs(roofDeck(b,top)!-76.332-17.65)<.1)
  assert.deepEqual(entry.steps,stair)
  const at=(s:number,d:number):Point=>[x+u*s-v*d,z+v*s+u*d]
  const apron=w.city.areas.find(a=>a.id===-institute)!
  const row=w.city.trees!.rows!.find(r=>r.id===-institute)!
  assert.equal(row.form,'Picea')
  assert.equal(apron.type,'pedestrian')
  for(const [a,b] of row.stems)assert.ok(Math.abs((a-x)*u+(b-z)*v)>3.4)
  for(const s of [-1,1])assert.ok(w.wall(...at(s*stair.width/2,2),.32))
  let h=w.ground(...at(0,8))
  for(let d=7.95;d>.4;d-=.05){
    const p=at(0,d),y=w.ground(...p)
    assert.ok(!w.wall(...p,.32))
    assert.ok(Math.abs(y-h)<.17)
    h=y
  }
  assert.ok(Math.abs(h-entry.floor)<.04)
})
