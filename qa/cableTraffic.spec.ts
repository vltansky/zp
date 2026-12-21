import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import type {City} from '../src/types.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import {lateral} from '../src/traffic.ts'

const {roads}:City=JSON.parse(readFileSync('data/city.json','utf8'))
const shape=roads.map(r=>[r.oneway,r.p[0],r.p.at(-1)])
const graph=lanesFor(roads)
test('cable traffic leaves deck and ramp geometry in map order',()=>{
  assert.deepEqual(roads.map(r=>[r.oneway,r.p[0],r.p.at(-1)]),shape)
})

test('both cable bridge directions connect to their approaches and the island loop',()=>{
  // Independent of the lane generator: the 30 March 2024 circulation plan.
  const routes=[
    [162975657,23566454,949070054,263983536,890160610,889621706,889621707,1023699544],
    [97232881,890160610,263983536,949070054,23566454],
    [97232881,890160610,306539904]
  ]
  for(const ids of routes){
    let lanes=graph.filter(l=>l.road.id===ids[0])
    for(const id of ids.slice(1)){
      const starts=lanes.flatMap(l=>l.next.slice(0,2)).filter(k=>k.road.id===id)
      assert.equal(starts.length,1,`missing usable turn to ${id}`)
      let edge=starts[0]
      for(let i=2;i<edge.road.p.length;i++){
        const next=edge.next.find(n=>n.road===edge.road)
        assert.ok(next,`broken road ${id} at ${edge.b}`)
        edge=next
      }
      lanes=[edge]
    }
  }
})

test('cable deck keeps city traffic in lanes two and three and reserves lane one for the island',()=>{
  const span=graph.filter(l=>l.road.id===890160610)
  assert.equal(span.length,2)
  for(const lane of span){
    const centres=new Set<number>()
    for(let seed=0;seed<20;seed++){
      const side=lane.sign*lateral(lane,seed,undefined,lane.len/2)
      centres.add(side)
    }
    const step=lane.road.w/3
    assert.deepEqual(centres,new Set(lane.sign===1?[0,step]:[-step]))
  }
})
