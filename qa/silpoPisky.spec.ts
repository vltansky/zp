import assert from 'node:assert/strict'
import test from 'node:test'
import {riser} from '../src/entrances.ts'
import {axis,block,pin,piers,withSilpoPisky} from '../src/places/scenery/silpoPisky.ts'
import {shopfronts} from '../src/storefronts.ts'
import type {Point} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld,{city}=world
const b=city.buildings.find(b=>b.id===block)!
const [[x,z],,,[a,c]]=b.p,length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
const at=(t:number,d:number):Point=>[x+t*u-d*v,z+t*v+d*u]

test('Novokuznetska 20 keeps the August entrance on the west wall north of the old pin',()=>{
  assert.equal(b.levels,9)
  assert.equal(withSilpoPisky(city),city)
  assert.equal(city.areas.filter(area=>area.id===-block).length,1)
  const [front]=shopfronts.get(b)!.get(b.p[0])!
  assert.equal(front.name,'Сільпо')
  assert.equal('node' in front.source&&front.source.node,pin)
  assert.ok(Math.abs(front.center-20.5)<.05)
})

test('walk from the car park up five steps to the glass, clear of the blue piers',()=>{
  const wall=(t:number,d:number)=>world.wall(...at(t,d),.3,undefined,true)
  assert.ok(wall(axis,1.56))
  for(const t of piers)assert.ok(wall(t,.82),String(t))
  for(let t=1;t<101;t+=.5)assert.ok(!wall(t,5))
  let prev=world.ground(...at(axis,20))
  for(let d=20;d>1.79;d-=.08){
    assert.ok(!wall(axis,d),String(d))
    const y=world.ground(...at(axis,d))
    assert.ok(Math.abs(y-prev)<riser+.04,String(d))
    prev=y
  }
  assert.ok(Math.abs(prev-world.ground(...at(axis,4.6))-5*riser)<.04)
  assert.ok(world.wall(...at(axis,3),.95))
})
