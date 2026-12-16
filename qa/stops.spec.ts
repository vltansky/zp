import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,distance} from '../src/geography.ts'
import {detailBlocked,frame} from '../src/mapDetail.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
city.details=JSON.parse(readFileSync(new URL('../data/details.json',import.meta.url),'utf8'))
const world=new World(city)
const nodes=city.items.filter(i=>i.type==='bus_stop')
const stops=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.kind==='bus_stop')

test('OSM stop inventory keeps explicit no separate from absence',()=>{
  assert.equal(nodes.length,251)
  assert.equal(new Set(nodes.map(n=>n.node)).size,nodes.length)
  assert.equal(nodes.filter(n=>n.stop?.shelter===false).length,44)
  assert.equal(nodes.filter(n=>n.stop?.shelter===true).length,119)
  assert.equal(nodes.filter(n=>n.stop?.bench===true).length,103)
  assert.equal(nodes.filter(n=>n.stop?.bin===true).length,50)
})
test('Poliaka platform faces the road, with an accessible front and solid posts',()=>{
  const stop=stops.find(d=>d.id==='stop/5028826021')
  assert.ok(stop)
  assert.deepEqual(stop.p[0],[78.14,-496.42])
  assert.ok(stop.stop?.shelter&&stop.stop.bench&&stop.stop.bin)
  const at=frame(stop)
  assert.ok(world.street(...at(0,.9),false,true).d<world.street(...at(0,-.9),false,true).d)
  assert.ok(world.wall(...at(-1.93,-.59),.1))
  assert.equal(world.wall(...at(0,.64),.28),false)
})
test('exposed stops preserve explicitly mapped furniture and no invisible bench',()=>{
  const bare=stops.find(d=>d.id==='stop/4282998690')
  assert.ok(bare)
  assert.equal(bare.stop?.shelter,false)
  assert.equal(detailBlocked(bare,...frame(bare)(0,-.39),.2),false)
  const seat=stops.find(d=>d.id==='stop/3048897386')
  assert.ok(seat)
  assert.equal(seat.stop?.shelter,false)
  assert.equal(seat.stop?.bin,true)
  assert.equal(detailBlocked(seat,...frame(seat)(0,-.39),.2),true)
})
test('recover Shevchenka at the kerb without moving the source or putting posts in lanes',()=>{
  const stop=stops.find(d=>d.id==='stop/442085330')
  assert.ok(stop?.stop?.shelter)
  assert.deepEqual(nodes.find(n=>n.node===442085330)?.p,[419.57,-214.74])
  assert.ok(distance(stop.p[0],[419.57,-214.74])<4)
  assert.ok(stops.length>=220)
  assert.equal(new Set(stops.map(d=>d.id)).size,stops.length)
  for(const s of stops){
    const {edge,d}=world.street(...s.p[0],false,true)
    assert.ok(edge&&d>edge.r.w/2+.4,s.id)
    assert.ok(world.near(...s.p[0]).covers.includes(s))
  }
})

test('unresolved stop inventory changes only after reviewing new placements',()=>{
  const mapped=new Set(stops.map(s=>s.id))
  const unresolved=nodes.filter(n=>!mapped.has('stop/'+n.node)).map(n=>n.node!).sort((a,b)=>a-b)
  assert.deepEqual(unresolved,[1735563374,1747386719,1747386720,1747386735,13252537198,13690495080,13690495083])
  for(const s of stops){
    const n=nodes.find(o=>'stop/'+o.node===s.id)!
    assert.ok(distance(n.p,s.p[0])<=6)
    for(const k of ['shelter','bin','bench'] as const)if(n.stop?.[k]!==undefined)assert.equal(s.stop?.[k],n.stop[k])
  }
})
