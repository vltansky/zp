import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {addLampMast,type HesMaterials} from '../src/dniproHesDetails.ts'
import {damWalkRise,forebayWay,lockWay,spillwayWay} from '../src/dniproHesPlan.ts'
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
