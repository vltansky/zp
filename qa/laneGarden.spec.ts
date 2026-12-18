import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {polyakWalk} from './polyakWalk.ts'
import {laneGarden,edgePoints} from '../src/laneGardenPlan.ts'
import {nearStem} from '../src/stemClearance.ts'

test('the planted seating pocket leaves the mapped service way and walk unobstructed',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
  assert.equal(laneGarden.filter(g=>g.kind==='seat').length,1)
  for(const item of laneGarden)for(const p of edgePoints(item)){
    const c=w.near(...p)
    assert.ok(!w.wall(...p,.5)&&!w.wet(...p)&&!nearStem(w,...p,.65))
    assert.ok(c.edges.every(e=>distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.4))
    assert.ok(c.walks.every(e=>!e.to||distance(p,nearest(...p,e.p,e.to))>1.32))
    assert.ok(polyakWalk.slice(1).every((end,i)=>distance(p,nearest(...p,polyakWalk[i],end))>2.8))
    assert.equal(w.near(...item.p),c)
  }
})
