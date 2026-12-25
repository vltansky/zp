import assert from 'node:assert/strict'
import test from 'node:test'
import {sobornyiRails,whiteKerb} from '../src/sobornyiMedian.ts'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'

const city=JSON.parse(readFileSync('data/city.json','utf8')) as City

test('one unbroken fence runs from Гончаренка to площа Маяковського',()=>{
  const rows=[...sobornyiRails(city)],row=(id:string)=>rows.find(r=>r.id===id)!.p
  const [west,east]=[row('192/rail'),row('190/rail')]
  assert.deepEqual(west.at(-1),east[0])
  assert.ok(Math.hypot(east.at(-1)![0]-west[0][0],east.at(-1)![1]-west[0][1])>370)
})

test('kerb stones by the fence alternate, the far side only near the pavilions',()=>{
  // About two metres off the fence towards each carriageway.
  const beside=(x:number,side:number)=>[x-side*1.26,315.7+(x-1058.5)*.812+side*1.55] as const
  assert.equal(whiteKerb(...beside(1060,1),2),true)
  assert.equal(whiteKerb(...beside(1060,1),3),false)
  assert.equal(whiteKerb(...beside(1060,-1),2),undefined)
  assert.equal(whiteKerb(...beside(1183,-1),2),true)
  assert.equal(whiteKerb(...beside(1400,1),2),undefined)
  assert.equal(whiteKerb(-19,-162,2),undefined)
})
