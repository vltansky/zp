import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance} from '../src/geography.ts'
import {siteFixtures} from './siteFixtures.ts'
import {walkGaps} from './walkGaps.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const points=siteFixtures(w)
test('the promenade is not an empty 68 m stretch past the paired lamps and seats',()=>{
  const clock=w.city.items.find(i=>i.type==='clock')!.p
  const near=points.filter(([,p])=>distance(clock,p)<150)
  assert.equal(near.filter(([k])=>k==='lamp').length,16)
  assert.equal(near.filter(([k])=>k==='seat').length,6)
  const path=w.city.roads.find(r=>r.id===804240739)!.p
  assert.ok(!walkGaps(path,p=>points.every(([,q])=>distance(p,q)>12)).some(g=>distance(clock,g.middle)<65))
})
test('include the landing lamps once and avoid blocked seats',()=>{
  assert.equal(points.filter(([k,p])=>k==='lamp'&&distance(p,[-830,1450])<36).length,3)
  assert.equal(new Set(points.map(p=>p.join('/'))).size,points.length)
  for(const [kind,p] of points)if(kind==='seat')assert.ok(!w.wall(...p,.4))
})
test('market alley lamps on both sides use one point per double standard',()=>{
  const lamps=points.filter(([k,p])=>k==='lamp'&&distance(p,[1274,302])<135)
  assert.ok(lamps.length>2)
  const sides=new Set(lamps.map(([,p])=>Math.sign((p[1]-389.57)*140.14+(p[0]-1204.35)*174.79)))
  assert.equal(sides.size,2)
})
