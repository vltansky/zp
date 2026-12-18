import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,nearest,distance} from '../src/geography.ts'
import {sites,flagField,towerFeet} from '../src/memorySites.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('mapped sites preserve their anchors and leave the walk through the memorial park open',()=>{
  assert.equal(sites.length,5)
  for(const {x,z,r} of sites){
    assert.ok(w.city.items.some(i=>i.type==='monument'&&i.p[0]===x&&i.p[1]===z))
    for(const e of w.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>r+e.r.w/2)
    assert.ok(!w.wall(x,z,r)&&!w.wet(x,z))
  }
})
test('the beacon leaves a walkable opening between the four feet',()=>{
  assert.equal(towerFeet.length,4)
  for(const [x,z] of towerFeet)assert.ok(Math.hypot(x,z)>1.1)
})
test('the flag field stays inside the enclosure without reproducing individual identities',()=>{
  const flags=flagField()
  assert.ok(flags.length>=200)
  const a:[number,number]=[579.71,-123.77],b:[number,number]=[590.31,-137.65]
  for(const {x,z} of flags)assert.ok(distance([x,z],nearest(x,z,a,b))>1)
})

test('every flag and wall foundation has a matching grass exclusion',async()=>{
  const {memorialPaving}=await import('../src/memorySites.ts')
  const covered=(x:number,z:number)=>memorialPaving.some(([u,v,width,depth,a])=>{
    const dx=x-u,dz=z-v
    return Math.abs(dx*Math.cos(a)+dz*Math.sin(a))<width/2&&Math.abs(dz*Math.cos(a)-dx*Math.sin(a))<depth/2
  })
  for(const f of flagField())assert.ok(covered(f.x,f.z))
  assert.ok(covered(5079.45,3891.51))
  assert.ok(!covered(158.04,4246.78))
})

test('Paved memorial courts follow verified rings and preserve the planted centres elsewhere',async()=>{
  const {onMemorialCourt,courts}=await import('../src/memorialCourtsPlan.ts')
  for(const {way,x,z,radius} of courts){
    const ring=w.city.roads.find(r=>r.id===way)!
    assert.deepEqual(ring.p[0],ring.p.at(-1))
    for(const p of ring.p)assert.ok(Math.abs(distance([x,z],p)-radius)<1.6)
    assert.ok(onMemorialCourt(x,z))
  }
  for(const p of [[3321.52,2138],[3338.53,2113.04],[-1247.69,-1184.63]])assert.ok(onMemorialCourt(p[0],p[1]))
  for(const p of [[5513.74,4433.99],[2694.5,2529.35],[660,-160],[-1238.87,-1195.93]])assert.ok(!onMemorialCourt(p[0],p[1]))
})
