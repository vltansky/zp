import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import {districtOf,renderZone} from '../src/neighbourhood.ts'
import city from '../data/city.json' with {type:'json'}
import type {Building} from '../src/types.ts'

test('local finish families respect explicit colours, surveyed profiles and commercial properties',()=>{
  const b:Building={id:11111,p:[[0,-120],[20,-140],[20,-120]],type:'apartments',levels:5}
  assert.equal(renderZone(b),'pravdy')
  assert.equal(renderZone({...b,p:b.p.toReversed()}),'pravdy')
  assert.equal(buildingStyle({...b,colour:'#bcd123'}).tint,0xbcd123)
  assert.equal(buildingStyle({...b,id:138150860}).tint,0xd79982)
  assert.equal(renderZone({...b,type:'retail'}),undefined)
  assert.equal(renderZone({...b,p:[[600,400],[600,405],[602,400]]}),undefined)
  assert.equal(districtOf(170,-387),'poliak')
  const homes=(city.buildings as Building[]).filter(b=>renderZone(b))
  assert.ok(homes.length>5&&homes.length<100,homes.length.toString())
})
