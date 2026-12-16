import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {skylineWalls} from '../src/riverSkyline.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {World} from '../src/geography.ts'
import {atriumPoint,palaceId,palaceParts,palacePoint,palaceDoor,palaceGrade,fixtures} from '../src/palacePlan.ts'
import type {Building,City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const hotel=city.buildings.find(b=>b.id===91234451)!

test('a sloping site has one window origin, complete bays and a separate parapet',()=>{
  const block:Building={id:0,type:'apartments',levels:9,height:29.7,colour:'#af7030',p:[[0,0],[32,0],[32,12],[0,12]]}
  const m=skylineWalls([block],x=>10+x/8)
  assert.equal(m.grid.length,16*4)
  assert.equal(m.tint.length,16*4)
  assert.equal(m.grid[4],10)
  assert.equal(m.grid[16+4],3)
  assert.ok(Math.abs(m.grid[9]-9.2)<1e-4)
  assert.ok(Math.abs(m.grid[1]+4/3.3)<1e-4)
  assert.equal(buildingStyle(block).tint,0xaf7030)
})

test('documented twin towers have a real void above the podium, an upper crossing and two crowns',()=>{
  assert.equal(hotel.id,palaceId)
  const parts=palaceParts(hotel)
  assert.equal(parts.filter(p=>p.kind==='tower').length,2)
  assert.equal(parts.filter(p=>p.kind==='crown').length,2)
  const bridge=parts.find(p=>p.kind==='bridge')!
  const base=parts.find(p=>p.kind==='podium')!
  assert.ok(bridge.low-base.high>35)
  assert.ok(bridge.high<=parts.find(p=>p.kind==='tower')!.high)
  const [a,b]=palacePoint(0,-12)
  assert.ok(palaceDoor(a,b,.4))
  assert.ok(!palaceDoor(...palacePoint(0,-16),.4))
  const far=skylineWalls([hotel],()=>0)
  // Both end walls on each wing have a single narrow opening per floor.
  const ends=far.tint.filter((v,i)=>i%16===3&&Math.floor(v/16)===9)
  assert.equal(ends.length,4)
  assert.ok(Math.max(...far.positions.filter((_,i)=>i%3===1))>65)
})

test('all supported skyline buildings stay within the existing single mesh budget',()=>{
  const s=skylineWalls(new World(city).city.buildings,()=>9)
  assert.ok(s.indices.length/3<14000)
  assert.ok(s.positions.every(Number.isFinite)&&s.grid.every(Number.isFinite))
  assert.equal(s.positions.length/3*4,s.grid.length)
  assert.equal(s.tint.length,s.grid.length)
})

test('the hotel entry has three treads, a clear approach and solid columns',()=>{
  const height=()=>20
  const at=(r:number)=>palaceGrade(...palacePoint(0,-7.95-r),height,20)
  assert.deepEqual([7.6,7.1,6.67,6.3].map(r=>Math.round(100*(at(r)-20))),[0,12,24,36])
  assert.equal(palaceDoor(...palacePoint(0,-14.1),.36),false)
  for(const {p} of fixtures)assert.equal(palaceDoor(...p,.26),true)
  assert.equal(palaceGrade(...palacePoint(0,3),height,20),20)
})

test('the palace entrance shares terrain and obstacles with the walking world',()=>{
  const w=new World(city)
  const base=w.height(...atriumPoint(0,7.31))
  const rise=[7.1,6.67,6.3].map(r=>Math.round((w.ground(...atriumPoint(0,r))-base)*100))
  assert.deepEqual(rise,[12,24,36])
  for(const f of fixtures)assert.equal(w.wall(...f.p,.3),true)
  assert.equal(w.wall(...atriumPoint(0,6.3),.36),false)
  assert.equal(w.wall(...atriumPoint(0,5.9),.36),true)
})
