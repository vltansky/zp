import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {osnovaAreas,osnovaBeam,osnovaGoal,osnovaWallBars} from '../src/edu/osnovaPlan.ts'
import {gorobchikShelter,gorobchikShelterApron} from '../src/gorobchikPlan.ts'
import {inside,World} from '../src/geography.ts'
import {detailBlocked,frame,type MapDetail} from '../src/mapDetail.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const details:MapDetail[]=JSON.parse(readFileSync('data/details.json','utf8'))
const world=new World({...city,details})

test('the mapped 2016 lift gate at Sobornyi 137 leaves an open passage beside its post',()=>{
  const gate=details.find(d=>d.id==='osm/n4366212136')!
  const post=frame(gate)(2.44,0)
  assert.ok(detailBlocked(gate,...post,.22))
  assert.ok(world.near(...post).solids.includes(gate))
  assert.equal(detailBlocked(gate,...gate.p[0],.93),false)
})

test('the new school and kindergarten supports fit in their archival yard locations',()=>{
  const school=world.city.campuses.find(c=>c.id==='w167619815')!
  const kindergarten=world.city.campuses.find(c=>c.id==='w167771407')!
  for(const {p,yaw,width} of [osnovaGoal,osnovaWallBars,osnovaBeam]){
    for(const u of [-width/2,width/2]){
      const foot:Point=[p[0]+u*Math.cos(yaw),p[1]+u*Math.sin(yaw)]
      assert.ok(inside(...foot,school.p))
      assert.equal(world.wall(...foot,.32,undefined,true),false)
      if(p===osnovaGoal.p)assert.ok(inside(...foot,osnovaAreas[2].p))
    }
  }
  const {p:[x,z],length,depth,yaw}=gorobchikShelter,c=Math.cos(yaw),s=Math.sin(yaw)
  for(const u of [-length/2+.22,length/2-.22])for(const v of [-depth/2+.21,depth/2-.21]){
    const foot:Point=[x+u*c-v*s,z+u*s+v*c]
    assert.ok(inside(...foot,kindergarten.p))
    assert.ok(inside(...foot,gorobchikShelterApron))
    assert.equal(world.wall(...foot,.32,undefined,true),false)
  }
})
