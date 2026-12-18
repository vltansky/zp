import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {memorialTrees} from '../src/memorialTrees.ts'

test('Tarasov rowans belong to a single page each and leave the transverse walks open',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const all=[...w.cells.values()].flatMap(c=>memorialTrees(w,c))
  assert.equal(all.length,30)
  for(const t of all){
    const c=w.near(t.x,t.z)
    assert.ok(memorialTrees(w,c).includes(t))
    for(const e of c.edges)assert.ok(distance([t.x,t.z],nearest(t.x,t.z,e.a,e.b))>e.r.w/2+.9)
    for(const other of all)if(t!==other)assert.ok(Math.hypot(other.x-t.x,other.z-t.z)>3)
  }
})
