import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {roofTop} from '../src/roofTops.ts'
import {buildBuildings} from './passageGeometry.mjs'
import type {Doorway} from '../src/doorways.ts'

const {world}=packedWorld
// Pre-change entry points from the playable city, not historical door counts.
const entries=new Map<number,[number,number][]>([
  [431096643,[[5690.39,4352.49],[5690.63,4346.30]]],
  [431096742,[[5677.22,4375.30],[5672.89,4369.80]]],
  [431096688,[]],[431096663,[]],
  [431096676,[[5790.68,4283.88],[5791.98,4274.03]]],
  [431096740,[[5790.15,4273.28],[5785.21,4267.29]]],
  [224255884,[]],[1232745762,[]],
  [200241934,[[-5396.20,3151.98],[-5405.52,3161.72]]],[362148246,[]]
])

test('the August retail survey has one storey at every LOD and keeps the same entrances',()=>{
  for(const [id,points] of entries){
    const b=world.city.buildings.find(b=>b.id===id)!
    const {style,eaves}=roofTop(world,b)
    assert.equal(style.levels,1,String(id))
    for(const lod of [0,1,2] as const){
      const group=buildBuildings([b],world.height,lod,world.doors)
      const doors:Doorway[]=group.userData.doors??[]
      assert.equal(doors.length,lod?0:points.length)
      if(!lod)for(const [x,z] of points){
        const d=doors.find(d=>Math.hypot(x-d.x,z-d.z)<.02)
        assert.ok(d&&d.kind==='door',String(id))
        for(let r=.4;r<=1.2;r+=.2)assert.ok(!world.wall(d.x+r*d.nx,d.z+r*d.nz,.32))
      }
      let peak=-Infinity
      group.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(Math.abs(peak-eaves-(id===431096676?1.47:0))<.02,String(id))
    }
  }
})

test('the Bazarna truss spans a walkable aisle and the adjacent apartments retain five floors',()=>{
  for(let k=-2;k<=15;k+=.25)assert.ok(!world.wall(5798-k*.79,4268.13+k*.613,.32))
  const home=world.city.buildings.find(b=>b.id===60905805)!
  assert.equal(roofTop(world,home).style.levels,5)
  assert.equal(world.city.buildings.find(b=>b.id===431096625)?.levels,undefined)
})
