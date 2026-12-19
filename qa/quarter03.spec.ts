import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const contours=[163552839,469058677,335996603,335996604,335996605,833771478]
const drives=[520861623,520861624,520861625]

function clearWay(p:Point[],id:number,offsets:number[],radius:number){
  for(const [k,[x,z]] of p.slice(0,-1).entries()){
    const [u,v]=p[k+1],dx=u-x,dz=v-z,length=Math.hypot(dx,dz)
    const steps=Math.ceil(length*4)
    for(let i=0;i<=steps;i++)for(const offset of offsets){
      const px=x+dx*i/steps-dz*offset/length,pz=z+dz*i/steps+dx*offset/length
      assert.ok(!world.wall(px,pz,radius),`clear way ${id} at ${px.toFixed(2)},${pz.toFixed(2)} offset ${offset}`)
    }
  }
}

test('all six mapped shells, the existing Sobornyi 232 and its door axes keep their source geometry',()=>{
  for(const id of contours){
    const b=city.buildings.find(b=>b.id===id)!
    const model=world.city.buildings.find(b=>b.id===id)!
    assert.deepEqual(model.p,b.p,`outline ${id}`)
    assert.deepEqual(model.entrances,b.entrances,`mapped entrances ${id}`)
  }
  assert.deepEqual(world.city.buildings.find(b=>b.id===163552839),city.buildings.find(b=>b.id===163552839))
  const b=world.city.buildings.find(b=>b.id===163552839)!
  assert.deepEqual(world.doors.get(b)?.map(d=>d.p),[[-895.0925,-1366.5375],[-909.0575,-1349.3725]])
})

test('the matched yard walks are clear across their width and preserve all service drives',()=>{
  const walks=world.city.roads.filter(r=>r.id<=-30600&&r.id>=-30605)
  assert.equal(walks.length,6)
  for(const {p,id,w} of walks)clearWay(p,id,[-w/3,0,w/3],.4)
  for(const id of drives){
    const r=world.city.roads.find(r=>r.id===id)!
    assert.deepEqual(r,city.roads.find(r=>r.id===id))
    clearWay(r.p,id,[0],.84)
  }
})

test('the 2016 corner at Sportyvna 6-A has a solid-backed rail, hedge and paved approach',()=>{
  const rail=world.city.details?.find(d=>d.id==='quarter03/sportyvna6a-rail')
  assert.ok(rail)
  assert.equal(rail.fenceType,'metal_bars')
  assert.equal(rail.plinth,.38)
  assert.ok(world.wall(...rail.p[1],.12))
  assert.ok(world.city.details?.some(d=>d.id==='quarter03/sportyvna6a-hedge'&&d.fenceType==='hedge'))
  assert.ok(world.city.areas.some(a=>a.id===-30610&&a.surface==='paving_stones'))
})
