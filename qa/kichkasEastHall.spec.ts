import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {kichkasHall} from '../src/places/scenery/kichkasHall.ts'
import {roofTop} from '../src/roofTops.ts'

test('the east Kichkas hall matches the angular height above the western approach without stacking extra floors',()=>{
  const w=packedWorld.world,b=w.city.buildings.find(b=>b.id===475604263)!
  const {eaves,style}=roofTop(w,b)
  assert.equal(style.levels,1)
  assert.equal(style.tint,0x78524c)
  const delta=eaves-w.ground(4588.4,-4184)-2.5
  const angle=Math.atan2(delta,Math.hypot(4666.125-4588.4,-4173.685+4184))*180/Math.PI
  assert.ok(angle>6&&angle<10,String(angle))
  for(const [x,z] of [[4588.4,-4184],[4597.3,-4165.2],[4629.9,-4077.4]]){
    for(let i=-20;i<=20;i++)assert.equal(w.wall(x+.18*i,z+.47*i,1.05),false)
  }
  assert.equal(kichkasHall(b),b)
  const adjacent=w.city.buildings.find(b=>b.id===475604264)!
  assert.equal(kichkasHall(adjacent),adjacent)
})
