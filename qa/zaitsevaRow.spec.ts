import assert from 'node:assert/strict'
import {test} from 'node:test'
import {row,withZaitsevaRow} from '../src/places/scenery/zaitsevaRow.ts'
import {inArea} from '../src/geography.ts'
import {packedWorld} from './packedWorld.ts'

test('The shop row on Zaitseva stands behind its driveway and off the parking',()=>{
  const {city,world}=packedWorld
  const patched=withZaitsevaRow(city)
  assert.equal(withZaitsevaRow(patched),patched)
  assert.equal(world.city.buildings.filter(b=>b.id===row.id).length,1)
  const [a,b,c]=row.p,length=Math.hypot(b[0]-a[0],b[1]-a[1])
  assert.ok(length>73&&length<76)
  const [u,v]=[(b[0]-a[0])/length,(b[1]-a[1])/length]
  for(let t=1;t<length;t+=2){
    const p=(out:number):[number,number]=>[a[0]+t*u-out*v,a[1]+t*v+out*u]
    assert.ok(world.wall(...p(-1),.3))
    assert.ok(!world.wall(...p(1.2),.4),`the front is clear at ${t}`)
    for(const lot of world.city.areas)if(lot.type==='parking')assert.ok(!inArea(...p(-12.4),lot))
  }
  for(const r of world.city.roads)for(const q of r.p)assert.ok(!inArea(...q,{p:row.p} as never),`road ${r.id}`)
  assert.ok(Math.hypot(c[0]-b[0],c[1]-b[1])<15)
})
