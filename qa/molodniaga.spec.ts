import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,nearest} from '../src/geography.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {poplarGrove} from '../src/khortytsia/molodniaga.ts'

test('four white poplars replace crown peaks on one dry clearing without blocking the beach path',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const c=w.near(-2456,30),grove=poplarGrove(c.i,c.j)!
  assert.equal(grove.trees.length,4)
  assert.equal(poplarGrove(c.i+1,c.j),undefined)
  assert.equal(poplarGrove(c.i,c.j-1),undefined)
  const crowns=[...decodeCrowns(c.i,c.j,c.crowns!)]
  const replaced=crowns.filter(([x,z])=>grove.replaces(x,z))
  assert.ok(replaced.length>=4&&replaced.length<=10)
  for(const t of grove.trees){
    const {x,z,h,stem}=t
    assert.equal(w.near(x,z),c)
    assert.ok(!w.wet(x,z)&&!w.wall(x,z,1))
    assert.ok(h>=23&&h<=25&&stem.circumference>=2.54&&stem.circumference<=3.23)
    assert.ok(replaced.some(([u,v,height])=>height>=19&&Math.hypot(x-u,z-v)<3))
    assert.ok(crowns.every(([u,v])=>grove.replaces(u,v)||Math.hypot(x-u,z-v)>5))
    for(const e of c.edges){
      const [u,v]=nearest(x,z,e.a,e.b)
      assert.ok(Math.hypot(x-u,z-v)>e.r.w/2+1.1)
    }
    for(const other of grove.trees)if(t!==other){
      const dx=x-other.x,dz=z-other.z
      assert.ok(Math.hypot(dx,dz)>1.5)
      assert.ok(Math.hypot(dx+6*(stem.dx-other.stem.dx),dz+6*(stem.dz-other.stem.dz))>Math.hypot(dx,dz))
    }
  }
})
