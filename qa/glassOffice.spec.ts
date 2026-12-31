import test from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {roadsideLights} from '../src/tramSupports.ts'
import {frame} from '../src/mapDetail.ts'
import {distance,nearest} from '../src/geography.ts'
import {glassOffice} from '../src/places/scenery/glassPlan.ts'

const {world}=packedWorld
test('the glass plant office keeps its surveyed footprint and outlook onto Diahonalna',()=>{
  const matches=world.city.buildings.filter(b=>b.id===glassOffice)
  assert.equal(matches.length,1)
  const [office]=matches
  assert.equal(office.type,'office')
  assert.equal(office.levels,2)
  const [x,z]=office.p[3],[u,v]=office.p[0]
  assert.ok(distance([x,z],[u,v])>40)
  assert.ok((u-x)*(-1171-z)-(v-z)*(1946-x)>0)
  assert.ok(world.wall(1979,-1141,.32))
})

test('both folded metal shelters face the correct carriageway and allow boarding on either side of the post',()=>{
  const pair=world.city.details!.filter(r=>r.id.startsWith('glass/'))
  assert.equal(pair.length,2)
  for(const s of pair){
    const at=frame(s),[p]=s.p
    const road=s.id==='glass/south'?132637605:36577565
    const edges=world.near(...p).edges.filter(e=>e.r.id===road)
    const offset=(u:number,v:number)=>Math.min(...edges.map(e=>distance(at(u,v),nearest(...at(u,v),e.a,e.b))))
    assert.ok(offset(0,1)<offset(0,0)-.96)
    assert.ok(world.wall(...at(0,.94),.18))
    for(const side of [-1,1]){
      assert.ok(offset(side*2.21,1.04)>3.5)
      assert.ok(world.wall(...at(side*2.11,.29),.26))
      for(let i=0;i<14;i++)assert.ok(!world.wall(...at(side,.32+i*.14),.32))
    }
  }
})

test('the two Zaporizhkoks shelters share the tram-facing verge and keep the approach open',()=>{
  const pair=world.city.details!.filter(s=>s.id.startsWith('zaporizhkoks/'))
  assert.equal(pair.length,2)
  const grey=pair.find(s=>s.id==='zaporizhkoks/grey')!
  const yellow=pair.find(s=>s.id==='zaporizhkoks/yellow')!
  assert.ok(distance(frame(grey)(6,0),yellow.p[0])<.05)
  for(const s of pair){
    const at=frame(s),{edge,q,d}=world.street(...s.p[0],false,true)
    assert.equal(edge?.r.id,132637605)
    assert.ok(distance(at(0,d),q)<.15)
    assert.ok(d>7&&d<8)
    for(const e of world.near(...s.p[0]).edges)if(e.r.id===132637605){
      for(const pole of roadsideLights(e))assert.ok(distance([pole.x,pole.z],s.p[0])>3.3)
    }
    assert.ok(world.wall(...at(0,-.8),.2))
    for(const side of [-1,1]){
      assert.ok(world.wall(...at(side*2.11,.25),.2))
      for(let i=0;i<15;i++)assert.ok(!world.wall(...at(side,.38+i*.23),.32))
    }
  }
  for(let i=-1;i<=4;i++)assert.ok(!world.wall(...frame(grey)(3,i),.34))
})
