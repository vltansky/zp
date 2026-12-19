import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,inArea,nearest} from '../src/geography.ts'
import {typed} from '../src/doorPlan.ts'
import {desirePlan} from '../src/desirePaths.ts'
import type {City} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()) as City)
const {paths,candidates}=desirePlan(world)
const homes=new Map([...world.walkPlans.keys()].map(b=>[b.id,b]))

// Class: stair doors of typed avenue homes (docs/places/desire-paths.md).
test('every typed-home door is measured once and only typed homes get trails',()=>{
  let doors=0
  for(const [b,list] of world.walkPlans)if(typed(world,b))doors+=list.length
  assert.equal(candidates.length,doors)
  assert.ok(doors>500,`${doors} doors`)
  for(const p of paths){
    const b=homes.get(p.building)
    assert.ok(b&&typed(world,b),`trail from ${p.building}`)
    assert.ok(p.ratio>1.4,`trail ${p.building}/${p.door} ratio ${p.ratio}`)
    assert.ok(p.width>=.4&&p.width<=.71,`width ${p.width}`)
  }
})

test('about two in three clear qualifying doors show a trail',()=>{
  const trodden=candidates.filter(c=>c.reason==='trodden').length
  const skipped=candidates.filter(c=>c.reason==='skipped').length
  assert.equal(trodden,paths.length)
  assert.ok(trodden>=50&&trodden<=120,`${trodden} trails`)
  const share=trodden/(trodden+skipped)
  assert.ok(share>.55&&share<.8,`share ${share}`)
})

test('trails stay off walls, water, parking, front-garden returns and the measured yards',()=>{
  const measured=world.city.buildings.filter(b=>b.id===114432041||b.id===52500958)
  assert.equal(measured.length,2)
  for(const p of paths){
    const id=`${p.building}/${p.door}`
    for(const q of p.trail){
      const [x,z]=q,c=world.near(x,z)
      assert.ok(!world.wall(x,z,.5),`${id} meets a wall at ${x},${z}`)
      assert.ok(!world.wet(x,z),`${id} in water at ${x},${z}`)
      assert.ok(!c.areas.some(a=>a.type==='parking'&&inArea(x,z,a)),`${id} on parking at ${x},${z}`)
      for(const s of c.solids){
        if(!s.id?.startsWith('return/'))continue
        assert.ok(distance(q,nearest(x,z,s.p[0],s.p[1]))>1,`${id} crosses ${s.id}`)
      }
      for(const b of measured)assert.ok(b.p.every((a,i)=>distance(q,nearest(x,z,a,b.p[(i+1)%b.p.length]))>=35),`${id} in measured yard ${b.id}`)
    }
  }
})
