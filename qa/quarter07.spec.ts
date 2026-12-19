import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const contours=[162825890,163557404,1191973439,139902938,163557398,163557379,163557380]
const drives=[379544422,529064387,529064388]
function clearWay(p:Point[],offsets:number[],radius:number,id:number){
  for(const [[x,z],[u,v]] of p.slice(0,-1).map((a,i)=>[a,p[i+1]])){
    const dx=u-x,dz=v-z,length=Math.hypot(dx,dz)
    const count=Math.ceil(length*4)
    for(let i=0;i<=count;i++)for(const offset of offsets){
      const a=x+dx*i/count-dz*offset/length,b=z+dz*i/count+dx*offset/length
      assert.ok(!world.wall(a,b,radius),`route ${id} obstructed near ${a.toFixed(2)},${b.toFixed(2)}`)
    }
  }
}

test('the seven mapped buildings and three service roads keep their outlines',()=>{
  for(const id of contours){
    const b=city.buildings.find(b=>b.id===id)!
    const current=world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(current.p,b.p)
    assert.deepEqual(current.entrances,b.entrances)
  }
  for(const id of drives){
    const r=world.city.roads.find(r=>r.id===id)!
    assert.deepEqual(r,city.roads.find(r=>r.id===id))
    clearWay(r.p,[0],.84,id)
  }
})

test('walks stay clear at their edges and the period hedges leave their gaps open',()=>{
  const walks=world.city.roads.filter(r=>r.id<=-70600&&r.id>=-70606)
  assert.equal(walks.length,7)
  for(const {p,id,w} of walks)clearWay(p,[-w/3,0,w/3],.4,id)
  const hedges=world.city.details?.filter(d=>d.id.startsWith('quarter07/hedge'))??[]
  assert.equal(hedges.length,3)
  for(const d of hedges)assert.ok(world.wall(...d.p[0],.12))
})

test('the 2016 porch and service wing have collision outside the source shells',()=>{
  const door=world.approaches.find(a=>a.buildingId===163557380)
  assert.ok(door?.steps)
  const at=(d:number):Point=>[door.x-d*door.v,door.z+d*door.u]
  assert.ok(!world.wall(...at(1.2),.4))
  assert.ok(world.ground(...at(.45))>world.ground(...at(3.1))+.12)
  const hall=world.approaches.find(a=>a.buildingId===162825890)
  assert.ok(hall)
  assert.ok(hall.solids.length>=2)
  for(const [u,v] of hall.solids){
    const p:Point=[hall.x+u*hall.u-v*hall.v,hall.z+u*hall.v+v*hall.u]
    assert.ok(world.wall(...p,.12))
  }
})
