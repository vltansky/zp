import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RoomCodes,apartmentWindows} from '../src/roomCodes.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))

test('inset windows preserve the physical room and do not occupy door or balcony codes',()=>{
  const codes=new RoomCodes()
  codes.pane(4,1,1.57,1.55,56,12,107)
  codes.pane(8,1,1.57,1.55,56,12,107,true)
  codes.pane(12,13,1.57,1.55,56,12,107,true)
  codes.balcony(16,.5,1)
  codes.pane(20,1,3.6,3.25,56,12,107,true)
  const a=codes.pack(20)
  assert.deepEqual([...a.slice(0,2)],[63,62])
  assert.deepEqual([...a.slice(12,15)],[63,62+144,a[2]])
  assert.ok(a.slice(24,36).every(x=>x===0))
  assert.deepEqual([...a.slice(36,39)],[0,128,255])
  assert.deepEqual([...a.slice(48,50)],[144,130])
})

test('both engineering academy residences share masonry and interior glazing',()=>{
  const pair=city.buildings.filter(b=>b.id===163557381||b.id===163557382)
  assert.equal(pair.length,2)
  for(const b of pair){
    assert.ok(apartmentWindows(b,false))
    const s=buildingStyle(b)
    assert.equal(s.levels,9)
    assert.ok(s.brick)
    assert.equal(s.tint,buildingStyle(pair[0]).tint)
  }
})
