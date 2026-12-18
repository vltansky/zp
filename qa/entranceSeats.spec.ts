import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {entranceSeats} from '../src/entranceSeats.ts'
import {offset} from '../src/benchPlan.ts'
import {yardPlan} from '../src/yardPlan.ts'
import {insideWalk} from '../src/paths.ts'
import {HOME} from '../src/profiles.ts'

test('yard seats face the entrance walk and preserve the mapped furniture',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const mapped=w.city.items.filter(i=>i.type==='bench')
  const seats=[...w.cells.values()].flatMap(c=>{
    const list=entranceSeats(w,c)
    for(const s of list)assert.equal(w.near(...s.p),c)
    return list
  })
  const home=seats.filter(s=>s.building===HOME)
  console.log('entrance benches',seats.length,'right',seats.filter(s=>s.right).length,'houses',new Set(seats.map(s=>s.building)).size,home)
  assert.equal(home.length,3)
  for(const {p,angle} of home)for(const t of [-.75,0,.75]){
    const q=offset(p,angle,t)
    for(let i=1;i<insideWalk.length;i++)assert.ok(distance(q,nearest(...q,insideWalk[i-1],insideWalk[i]))>.98)
  }
  assert.ok(home.every(s=>s.right))
  assert.ok(seats.some(s=>!s.right))
  assert.equal(new Set(seats.map(s=>s.door.join(','))).size,seats.length)
  for(const {door,p,angle} of seats){
    assert.ok(!mapped.some(i=>distance(i.p,door)<6))
    const toward=(door[0]-p[0])*Math.sin(angle)+(door[1]-p[1])*Math.cos(angle)
    const parallel=home.some(s=>s.p===p)&&Math.abs(toward+.86)<.01
    assert.ok(parallel||Math.abs(toward-2.08)<.01)
    for(const t of [-.75,0,.75]){
      const q=offset(p,angle,t)
      assert.ok(!yardPlan(w,w.near(...q)).some(o=>distance(q,[o.x,o.z])<(o.kind==='bins'?2.47:2.95)))
      assert.ok(!w.wall(...q,.4)&&!w.wet(...q))
      assert.ok(!w.near(...q).walks.some(d=>d.to&&distance(q,nearest(...q,d.p,d.to))<1.55))
      assert.ok(!seats.some(s=>s.p!==p&&distance(s.p,q)<1.2))
    }
  }
})
