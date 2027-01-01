import {test} from 'node:test'
import assert from 'node:assert/strict'
import {distance,nearest,isRail} from '../src/geography.ts'
import {frame} from '../src/mapDetail.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

const {world}=packedWorld

test('Motor Sich gatehouse faces the tram with a clear central walk between two groups of spruce',()=>{
  const gate=world.city.buildings.find(b=>b.id===161851495)!
  const row=world.city.trees!.rows!.find(r=>r.id===-gate.id)!
  assert.equal(row.form,'Picea')
  assert.equal(row.stems!.length,6)
  for(const lod of [0,1,2] as const){
    const group=buildBuildings([gate],world.height,lod)
    const doors=group.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(!lod){
      const [{x,z,nx,nz}]=doors
      assert.ok(Math.hypot(x-6589.11,z-2457.56)<.3&&nx>.96&&nz>.15)
      for(let d=.5;d<12;d+=.25)assert.ok(!world.wall(x+d*nx,z+d*nz,.32),String(d))
    }
    group.traverse(o=>{if('geometry' in o)o.geometry.dispose()})
  }
})

test('the cathedral shelter faces the nearest tram track and keeps the sidewalk open',()=>{
  const stop=world.near(6605,2437).details.find(d=>d.id==='tram-platform/1738071207')!
  assert.equal(stop.kind,'shelter')
  const at=frame(stop)
  for(const u of [-2.21,0,2.21]){
    const p=at(u,1)
    assert.ok(!world.wall(...p,.3))
    assert.ok(!world.wall(...at(u,-1.8),.32))
    const rails=world.near(...p).edges.filter(e=>isRail(e.r))
    const gap=Math.min(...rails.map(e=>distance(p,nearest(...p,e.a,e.b))))
    assert.ok(gap>2.2&&gap<2.6,String(gap))
  }
  for(const u of [-1.93,1.93])assert.ok(world.wall(...at(u,-.59),.1))
})
