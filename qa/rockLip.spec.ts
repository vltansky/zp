import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import type {City} from '../src/types.ts'
import {lipStones} from '../src/khortytsia/rockLip.ts'

test('low granite projects in separate groups with the same main slabs at distance',()=>{
  const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
  const arcs=city.islandBanks!.rim.flatMap(([a,b,p,k])=>k==='rock'?[[a,...p,b]]:[])
  assert.ok(arcs.length>60)
  const close=arcs.flatMap(p=>lipStones(p,0))
  const far=arcs.flatMap(p=>lipStones(p,1))
  assert.deepEqual(far,close.filter(s=>s.major))
  assert.ok(far.length>140&&close.length<900&&close.length>far.length*1.6)
  assert.ok(far.filter(s=>s.length>1.25).length>50)
  for(const p of arcs){
    const stones=lipStones(p,0)
    for(const s of stones){
      assert.ok(s.height<.32&&s.length<2)
      assert.ok(p.some(([x,z])=>Math.hypot(x-s.x,z-s.z)<2))
    }
    for(const s of stones.filter(s=>s.major)){
      const others=stones.filter(t=>t.major&&s!==t)
      assert.ok(others.every(t=>Math.hypot(t.x-s.x,t.z-s.z)>2))
    }
  }
})
