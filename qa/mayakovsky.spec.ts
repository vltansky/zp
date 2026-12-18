import {entrances,stairs} from '../src/entrances.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import city from '../data/city.json' with {type:'json'}
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Building} from '../src/types.ts'

const building=(id:number)=>(city.buildings as Building[]).find(b=>b.id===id)!
test('the Polytechnic portico faces Universytetska across the projecting central bay',()=>{
  const b=building(242350182)
  assert.deepEqual(b.p.slice(37,39),[[5540.83,3613.57],[5523.39,3592.46]])
  assert.equal(buildingStyle(b).rise,4.5)
})
test('the two halves of Sobornyi 186 share a five-storey facade',()=>{
  const main=buildingStyle(building(112577435))
  const wing=buildingStyle(building(1383635459))
  assert.deepEqual([wing.levels,wing.rise,wing.tint],[main.levels,main.rise,main.tint])
})
test('the avenue blocks keep their mapped floors and taller street elevations',()=>{
  for(const id of [60908477,60908481,112577440]){
    const b=building(id), style=buildingStyle(b)
    assert.equal(style.levels,b.levels)
    assert.ok(style.rise>=3.5)
  }
})

test('campus halls use their own elevations even with generic map tags',()=>{
  for(const [id,levels] of [[60905957,5],[60905894,5],[60905952,9],[60905920,9]]){
    const style=buildingStyle(building(id))
    assert.equal(style.profile?.[0],levels)
  }
  assert.equal(buildingStyle(building(60905896)).profile,undefined)
})

test('each raised entrance has a walkable approach on the original facade',()=>{
  for(const [id,edge] of [[242350182,37],[60905957,3],[60905894,2],[60905952,11],[60905920,6]]){
    assert.equal(stairs.get(id)?.edge,edge)
    const [landing]=entrances([building(id)],()=>43)
    const x=landing.x-landing.v,z=landing.z+landing.u
    assert.equal(landing.ground(x,z,40),landing.floor)
    assert.ok(!landing.blocked(x,z,.3))
    assert.ok(landing.blocked(x,z,1))
  }
})
