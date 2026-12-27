import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {giraffeCentre,giraffeYaw} from '../src/labourParkMemory.ts'
import {parkWalks} from '../src/parkWalks.ts'

test('the running drums stand on the grass inside the fork, clear of the paths and their trees',()=>{
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const blocked=buildLandmarkObstacles(w.city)
  const [x,z]=giraffeCentre
  const c=Math.cos(giraffeYaw),s=Math.sin(giraffeYaw)
  const cell=w.near(x,z)
  for(const t of parkWalks(w,cell))assert.ok(Math.hypot(x-t.x,z-t.z)>1.5,JSON.stringify(t))
  for(const e of cell.edges)assert.ok(distance(giraffeCentre,nearest(x,z,e.a,e.b))>e.r.w/2+1.4,String(e.r.id))
  for(const u of [-.55,0,.55])for(const v of [-.78,0,.78]){
    assert.ok(blocked(x+u*c+v*s,z+v*c-u*s,.2))
    assert.ok(!w.wall(x+u*c+v*s,z+v*c-u*s,.25)&&!w.wet(x+u*c+v*s,z+v*c-u*s))
    assert.ok(Math.abs(w.height(x+u*c+v*s,z+v*c-u*s)-w.ground(x,z))<.14)
  }
  for(const u of [-1.56,1.56])for(const v of [-1,0,1])assert.ok(!blocked(x+u*c+v*s,z+v*c-u*s,.35))
})
