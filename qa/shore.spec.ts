import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const player=new Player(w)

test('Central Beach footway continues over water, turns at the T and stops at its edge',()=>{
  const route:Point[]=[[-817.26,1381.87],[-822.54,1386.37],[-854.03,1427.53],[-812.4,1463.4]]
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1], [u,v]=route[i]
    for(let k=0;k<=180;k++){
      const a=x+(u-x)*k/180,b=z+(v-z)*k/180
      assert.ok(player.free(a,b,false),`gap at ${a}, ${b}`)
    }
  }
  assert.ok(w.wet(-850,1423))
  assert.ok(!player.free(-850,1423,true))
  assert.ok(!player.free(-864,1439,false))
  assert.ok(w.ground(-850,1423)>w.height(-850,1423)+1)
  assert.ok(!player.free(-806,1468.5,false),'solid base of the end marker')
})

test('beach surfaces and the offshore dock network stay separate from dry roads',()=>{
  const shore=w.city.shore!
  assert.equal(shore.piers.length,87)
  assert.equal(shore.piers.filter(p=>p.line).length,37)
  assert.equal(new Set(shore.piers.map(p=>p.id)).size,87)
  for(const p of shore.piers){
    assert.ok(p.p.length>=3)
    for(const [x,z] of p.p){
      assert.ok(w.near(x,z).piers?.includes(p))
      assert.ok(Number.isFinite(w.ground(x,z)))
    }
  }
  assert.ok(shore.furniture.length>10)
  for(const {p} of shore.furniture){
    assert.equal(w.wet(...p),false)
    assert.ok(w.wall(...p,.32))
  }
  assert.ok(!w.near(0,0).piers)
})

test('railings and mooring posts block the body, leaving the shore entrance open',()=>{
  assert.ok(!player.free(-825.55,1446.74))
  assert.ok(!player.free(-849.96,1426.88),'cannot cut the corner through the railing')
  assert.ok(!player.free(-811.43,1468.4))
  assert.ok(player.free(-822.54,1386.37))
})
