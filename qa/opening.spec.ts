import {test} from 'node:test'
import assert from 'node:assert/strict'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {destination} from '../src/blockLayout.ts'
import type {City} from '../src/types.ts'
import {readFileSync} from 'node:fs'

test('the unlinked opening faces the towers from the centre lane, ordinary car entry stays unchanged',()=>{
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const world=new World(city)
  const at=destination(city.places.find(p=>p.id==='april')!)
  const p=new Player(world)
  p.place(at)
  assert.equal(p.toggle('opening'),true)
  const {edge,d}=world.street(p.x,p.z,false,true)
  assert.equal(edge?.r.id,29498247)
  assert.ok(Math.cos(p.yaw-2.258)>.999&&p.free(p.x,p.z))
  assert.ok(d<.01,'distance from centre lane in metres '+d)
  p.place(at)
  p.toggle()
  assert.ok(Math.abs(world.street(p.x,p.z,false,true).d-1.9095)<.01)
})
