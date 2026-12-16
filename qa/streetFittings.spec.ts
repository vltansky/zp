import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {streetFittings} from '../src/streetFittings.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('fittings stay on their own page and off crossing and entrance axes',()=>{
  const seen=new Set<string>(),counts=new Map<string,number>()
  for(const c of [...w.cells.values()])for(const f of streetFittings(w,c)){
    const {x,z,kind}=f
    assert.equal(w.near(x,z),c)
    const id=x+','+z
    assert.ok(!seen.has(id),id)
    seen.add(id)
    counts.set(kind,(counts.get(kind)??0)+1)
    assert.ok(!w.wet(x,z)&&!w.wall(x,z,.24))
    if(kind==='seat'){
      assert.ok(!c.walks.some(d=>d.to&&distance([x,z],nearest(x,z,d.p,d.to))<1.9))
    }else if(kind!=='block'){
      const {edge,d}=w.street(x,z,false,true)
      assert.ok(edge&&!edge.r.bridge&&d<edge.r.w/2-.29,id)
    }
  }
  console.log(Object.fromEntries(counts))
  assert.equal(counts.get('block'),3)
  for(const kind of ['grate','lid','seat'])assert.ok((counts.get(kind)??0)>50,kind)
})
