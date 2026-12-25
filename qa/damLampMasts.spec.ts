import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {addCraneRunway,addLampMast,type HesMaterials} from '../src/dniproHesDetails.ts'
import {damWalkRise,forebayWay,lockWay,spillwaySections,spillwayWay} from '../src/dniproHesPlan.ts'
import type {Batch} from '../src/street.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const mat=new T.MeshStandardMaterial()
const mats=new Proxy({},{get:()=>mat}) as HesMaterials

// Every member of a dam lamp mast must stay within reach of its own column:
// a strut stamped in scaled world coordinates once ran hundreds of metres over the reservoir.
test('every DniproHES lamp-mast member stays next to its column',()=>{
  for(const id of [spillwayWay,forebayWay,lockWay]){
    const road=w.city.roads.find(r=>r.id===id)!
    const run=w.crossingAt(...road.p[1])!
    assert.equal(run.road.id,id)
    for(const s of run.masts()){
      const [x,,z]=run.pos(s,-(run.profile.half),damWalkRise)
      const members:{c:T.Vector3,len:number}[]=[]
      const batch={stamp:(_g:unknown,_m:unknown,px:number,py:number,pz:number,sx:number)=>{
        members.push({c:new T.Vector3(px,py,pz),len:sx})
      }} as unknown as Batch
      addLampMast(batch,run,s,mats)
      assert.ok(members.length>0)
      for(const {c,len} of members){
        assert.ok(Math.hypot(c.x-x,c.z-z)<8,`${id} mast at ${s.toFixed(1)} has a member centred ${Math.hypot(c.x-x,c.z-z).toFixed(1)} m away`)
        assert.ok(len<10,`${id} mast at ${s.toFixed(1)} has a ${len.toFixed(1)} m member`)
      }
    }
  }
})

test('the elevated crane runway follows all 47 reservoir-side spans and supports both cranes',()=>{
  const run=w.damCrossings.get(spillwayWay)!
  const sections=spillwaySections(run)
  const members:{x:number,z:number,t:number,h:number,len:number,height:number,width:number}[]=[]
  const batch={stamp:(_g:unknown,_m:unknown,x:number,y:number,z:number,len:number,height:number,width:number)=>{
    const {s,t}=run.locate(x,z)
    members.push({x,z,t:t-run.profile.half,h:y-run.top(s),len,height,width})
  }} as unknown as Batch
  addCraneRunway(batch,run,sections,48.5,mats)
  const piers=members.filter(m=>m.height>6&&m.width>9)
  assert.equal(piers.length,48)
  for(const [i,{s}] of sections.entries()){
    const pier=piers[i]
    const [x,,z]=run.pos(s,run.profile.half+6)
    assert.ok(Math.hypot(pier.x-x,pier.z-z)<.01&&pier.t>pier.width/2&&pier.h+pier.height/2>3.9)
    if(!i)continue
    // On a bend the centre of a straight girder is off the curved road axis.
    for(const offset of [1.2,10.8]){
      const [a,,b]=run.pos(sections[i-1].s,run.profile.half+offset)
      const [c,,d]=run.pos(s,run.profile.half+offset)
      const span=members.filter(m=>Math.hypot(m.x-(a+c)/2,m.z-(b+d)/2)<.01&&m.len>=Math.hypot(c-a,d-b))
      assert.ok(span.some(m=>m.height>1.5&&m.h>4))
      assert.ok(span.some(m=>Math.abs(m.h+m.height/2-6.1)<.05))
    }
  }
  // The 2016 towers stand about 33 m above the rail, one of them by station 787.
  const legs=members.filter(m=>m.len>30)
  assert.equal(legs.length,8)
  assert.equal(legs.filter(m=>Math.abs(run.locate(m.x,m.z).s-787)<6).length,4)
  const trucks=members.filter(m=>m.len>16&&m.height>.7&&m.width>.5)
  assert.equal(trucks.length,4)
  for(const m of trucks)assert.ok(Math.abs(m.h-m.height/2-6.1)<.1)
})
