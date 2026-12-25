import {World,distance,nearest} from '../src/geography.ts'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {barrows,sichBarrows,barrowRise,barrowGrade,stoneCircles,exhibits,uprightStones,circleStones} from '../src/barrows.ts'

test('nine museum mounds and three beside the Sich taper into the surrounding terrain',()=>{
  assert.equal(barrows.length,9)
  assert.equal(sichBarrows.length,3)
  for(const {x,z,rise,r} of [...barrows,...sichBarrows]){
    assert.equal(barrowRise(x,z),rise)
    assert.ok(barrowRise(x+r*.7,z)>0)
    assert.ok(barrowRise(x+r,z)<.01)
    assert.ok(Math.abs(barrowRise(x+r-.1,z))<.01)
  }
  assert.equal(barrowRise(0,0),0)
  assert.equal(stoneCircles.length,2)
})

test('stone groups leave the lapidarium spokes and the path beside the cromlech open',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  assert.equal(exhibits.length,12)
  for(const {x,z} of [...exhibits,...uprightStones,...circleStones]){
    for(const e of w.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+.65,String([x,z]))
    assert.ok(!w.wall(x,z,.6)&&!w.wet(x,z))
  }
  for(const b of barrows)assert.ok(barrowGrade(b.x,b.z)>0)
})

test('the rebuilt Sich mounds stand clear of the paths and the stockade',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const stockade=w.city.areas.find(a=>a.type==='palisade')!.p
  for(const {x,z,r} of sichBarrows){
    assert.ok(barrowGrade(x,z)>.5,String([x,z]))
    for(const e of w.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>r+e.r.w/2-.25,String([x,z]))
    for(let i=0;i<stockade.length;i++)
      assert.ok(distance([x,z],nearest(x,z,stockade[i],stockade[(i+1)%stockade.length]))>r+4)
  }
  // Terrain between the groups and just outside them is untouched.
  for(const [x,z] of [[-2700,-830],[-2650,-800],[-1300,-1246],[0,0],[-2745,-800]])assert.equal(barrowGrade(x,z),0)
})
