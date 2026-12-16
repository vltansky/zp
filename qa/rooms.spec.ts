import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {apartmentWindows,RoomCodes} from '../src/roomCodes.ts'
import type {City} from '../src/types.ts'
import {avenueTower} from '../src/aprilPlan.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('home, both towers and surveyed blocks opt in without adding rooms to schools or offices',()=>{
  for(const id of [138150860,164372305,312042971,92417267]){
    const b=city.buildings.find(b=>b.id===id)!
    assert.ok(apartmentWindows(b,!!avenueTower(b)))
  }
  const publicUse=city.buildings.filter(b=>['school','hospital','office','industrial','retail'].includes(b.type))
  assert.ok(publicUse.length>100)
  assert.ok(publicUse.every(b=>!apartmentWindows(b,false)))
})

test('glass codes stay aligned with the original quads across skipped doors, signs and cropped glass',()=>{
  const codes=new RoomCodes()
  for(const idx of [12,13,14,15])codes.pane(4*(idx-11),idx,1.4,1.8,12,70,-182)
  codes.pane(24,6,1.4,1.8,12,70,-182)
  codes.pane(28,1,.45,.55,12,70,-182)
  codes.pane(32,3,1.4,1.8,12,74,-182)
  const packed=codes.pack(36)
  assert.equal(packed.length,36*3)
  assert.equal(packed.slice(0,20*3).some(Boolean),false)
  assert.equal(packed.slice(24*3,28*3).some(Boolean),false)
  assert.equal(packed.slice(32*3).some(Boolean),false)
  for(const vertex of [20,21,22,23])assert.deepEqual(packed.slice(vertex*3,vertex*3+3),packed.slice(60,63))
  assert.equal(packed[60],56)
  assert.equal(packed[61],72)
  assert.notEqual(packed[62],packed[86])
  const again=new RoomCodes()
  again.pane(4,6,1.4,1.8,12,70,-182)
  assert.deepEqual(again.pack(4).slice(0,3),packed.slice(60,63))
})
