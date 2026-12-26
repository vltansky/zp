import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {apartmentWindows,RoomCodes} from '../src/roomCodes.ts'
import {roundPane} from '../src/fanlight.ts'
import type {Face} from '../src/masonry.ts'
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

test('public glass gets a variant without a room, housing windows and balconies keep their own codes',()=>{
  const codes=new RoomCodes()
  codes.sash(4,3,1.4,1.8,12,70,-182,false)
  codes.sash(8,3,1.4,1.8,12,70,-182,true)
  codes.sash(12,3,7,5,12,70,-182,false)
  codes.sash(16,13,1.4,1.8,12,70,-182,false)
  codes.sash(20,3,1.4,1.8,12,70,-182,true)
  codes.pane(20,3,1.4,1.8,12,70,-182)
  codes.sash(24,3,1.4,1.8,12,70,-182,true)
  codes.balcony(24,.5,1)
  const a=codes.pack(24),code=(quad:number)=>[...a.slice(quad*12,quad*12+3)]
  assert.deepEqual(code(0).slice(0,2),[0,0])
  assert.ok(code(0)[2]>=32)
  for(const bare of [1,2])assert.ok(code(bare)[2]>0&&code(bare)[2]<32)
  assert.deepEqual(code(3),[0,0,0])
  assert.equal(code(4)[0],56)
  assert.deepEqual(code(5),[0,128,255])
})

test('wide and tall public glazing is hung with tulle, while stairs, doors and slivers stay bare',()=>{
  const codes=new RoomCodes(),bare=(k:Uint8Array)=>k[0]===0&&k[1]===0&&k[2]>0&&k[2]<32,hall=(k:Uint8Array)=>k[0]===1&&k[1]===0&&k[2]>0&&k[2]<32
  const quads=[[6,3,false,hall],[1.3,8,false,hall],[6,3,true,bare],[.5,8,false,bare],[1.4,1.8,true,bare]] as const
  for(let seed=0;seed<40;seed++)for(const [i,[w,h,stair]] of quads.entries())
    codes.sash(4*(seed*quads.length+i+1),3,w,h,12+seed*1.7,70+i,-182,stair)
  const packed=codes.pack(4*40*quads.length)
  for(let seed=0;seed<40;seed++)for(const [i,q] of quads.entries()){
    const at=12*(seed*quads.length+i)
    assert.ok(q[3](packed.slice(at,at+3)))
  }
})

test('unlit arches are dressed like the sash below, lit ones keep their evening code',()=>{
  const codes=(index:number)=>{
    const rooms=new RoomCodes(),positions:number[]=[]
    const f={x:0,z:0,u:1,v:0,batches:{glass:{positions,rooms,quad(){}}},
      vertex(b:{positions:number[]},p:number[]){b.positions.push(...p)}} as unknown as Face
    roundPane(f,3,5,1,0,.1,index,6)
    return rooms.pack(24)
  }
  const dark=codes(5)
  for(let v=0;v<24;v++)assert.deepEqual([...dark.slice(3*v,3*v+2),dark[3*v+2]>0&&dark[3*v+2]<32],[0,0,true])
  assert.ok(codes(4).every(n=>n===0))
})
