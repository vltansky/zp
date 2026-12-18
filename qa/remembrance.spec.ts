import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {remembrance} from '../src/remembrance.ts'
import {parkWalks} from '../src/parkWalks.ts'

test('both memorial strips keep the transverse walks and nearby seating clear',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const all=[...w.cells.values()].flatMap(c=>remembrance(w,c))
  for(const way of [1531883634,1531883635])assert.equal(all.filter(s=>s.way===way).length,7)
  for(const panel of all){
    for(let i=-3.8;i<=3.81;i+=.2){
      const x=panel.x+i*panel.dx,z=panel.z+i*panel.dz,c=w.near(x,z)
      assert.ok(!w.wall(x,z,.6)&&!w.wet(x,z))
      for(const e of c.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+.55,JSON.stringify(panel))
      for(const f of parkWalks(w,c))assert.ok(Math.hypot(x-f.x,z-f.z)>1.4,JSON.stringify(panel))
    }
  }
})
