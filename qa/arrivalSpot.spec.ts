import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inside,nearest} from '../src/geography.ts'
import {arrivalSpot,clear,facing} from '../src/arrivalSpot.ts'
import type {AddressData} from '../src/addressSearch.ts'
import type {City,Point} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'

const city:City=surveyWorld.city
const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
const world=surveyWorld.world
const targets:Point[]=[
  ...data.addresses.map(a=>[a[2],a[3]] as Point),
  ...data.crossings.map(c=>[c[2],c[3]] as Point),
  ...data.streets.map(s=>[s[1],s[2]] as Point),
  ...data.landmarks.map(m=>[m[2],m[3]] as Point),
]
// Use the resolved shop footprints. The raw fuel outlines include drive-through canopies.
const footprint=(x:number,z:number)=>world.city.buildings.some(b=>inside(x,z,b.p))

test('every destination has a clear spot outside buildings, on foot and by car',()=>{
  for(const drive of [false,true]){
    const far:Point[]=[]
    for(const target of targets){
      const s=arrivalSpot(world,target,drive)
      assert.ok(s,'no spot near '+target)
      assert.ok(clear(world,s.x,s.z,drive,s.yaw),'blocked at '+[s.x,s.z])
      assert.equal(s.drive,drive)
      if(Math.hypot(s.x-target[0],s.z-target[1])>230)far.push(target)
    }
    assert.deepEqual(far,[])
  }
})

test('a sample of spots never lies inside any footprint of the whole city',()=>{
  // The cell walls cover footprints crossing a cell. This independent check
  // scans every footprint for one spot in fifty.
  for(let i=0;i<targets.length;i+=50){
    for(const drive of [false,true]){
      const s=arrivalSpot(world,targets[i],drive)!
      assert.ok(!footprint(s.x,s.z),'inside a building at '+[s.x,s.z])
      assert.ok(Number.isFinite(world.ground(s.x,s.z)))
    }
  }
})

test('a walker faces the building and stands on the pavement in front of it',()=>{
  const row=data.addresses.find(a=>data.streets[a[0]][0]==='Соборний проспект'&&a[1]==='152')!
  const target:Point=[row[2],row[3]]
  const s=arrivalSpot(world,target,false)!
  assert.ok(Math.abs(Math.sin(s.yaw-facing([s.x,s.z],target)))<1e-9)
  assert.ok(Math.hypot(s.x-target[0],s.z-target[1])<45)
  // Not standing in the avenue's carriageway.
  const {edge,d}=world.street(s.x,s.z,false,true)
  assert.ok(!edge||d>=edge.r.w/2-.5,'on the carriageway '+d)
})

test('a driver stops in a lane along the road, the building on the right where allowed',()=>{
  let right=0,total=0
  for(let i=0;i<data.addresses.length;i+=7){
    const a=data.addresses[i],target:Point=[a[2],a[3]]
    const s=arrivalSpot(world,target,true)!
    // Every address in the city has a road within reach.
    const edge=s.edge!
    assert.ok(edge,'no lane near '+target)
    const [qx,qz]=nearest(s.x,s.z,edge.a,edge.b)
    assert.ok(Math.hypot(qx-s.x,qz-s.z)<edge.r.w/2,'off the carriageway at '+[s.x,s.z])
    const ux=edge.b[0]-edge.a[0],uz=edge.b[1]-edge.a[1]
    // The heading runs along the segment, one way or the other.
    assert.ok(Math.abs(Math.sin(s.yaw)*uz+Math.cos(s.yaw)*ux)/Math.hypot(ux,uz)<.02)
    if(edge.r.oneway)assert.ok(Math.sin(s.yaw)*ux-Math.cos(s.yaw)*uz>0,'against a one-way road')
    // (cos yaw, sin yaw) points to the driver's right.
    if(Math.cos(s.yaw)*(target[0]-s.x)+Math.sin(s.yaw)*(target[1]-s.z)>0)right++
    total++
  }
  assert.ok(right/total>.85,right+' of '+total)
})

test('the live check moves the arrival off a blocked spot',()=>{
  const row=data.addresses.find(a=>data.streets[a[0]][0]==='вулиця Сталеварів'&&a[1]==='15')!
  const target:Point=[row[2],row[3]]
  const first=arrivalSpot(world,target,false)!
  // A parked car or kiosk on the first spot.
  const blocked=(x:number,z:number)=>Math.hypot(x-first.x,z-first.z)<3
  const s=arrivalSpot(world,target,false,(x,z,d,yaw)=>!blocked(x,z)&&clear(world,x,z,d,yaw))!
  assert.ok(Math.hypot(s.x-first.x,s.z-first.z)>=3)
  assert.ok(clear(world,s.x,s.z,false,s.yaw))
})

test('industrial addresses on Dniprovske highway lead to lanes by the site boundary',()=>{
  for(const id of ['w110450600','w110450599','w110450602']){
    const row=data.addresses.find(a=>a[4]===id)!
    const spot=arrivalSpot(world,[row[2],row[3]],true)!
    assert.ok(spot.edge,id)
    assert.ok(Math.hypot(spot.x-row[2],spot.z-row[3])<100,id)
  }
})
