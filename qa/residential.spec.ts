import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'
import {estimatedFloors,floorBand} from '../src/residential.ts'

const {buildings}:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const block=(id:number)=>buildings.find(b=>b.id===id)!

test('Divnohorska and Patriotychna low rises no longer get five floors',()=>{
  for(const id of [164372296,164372284,164372364,164433974,164433985])assert.equal(estimatedFloors(block(id)),2)
  assert.equal(estimatedFloors(block(164033381)),9)
  assert.equal(estimatedFloors(block(52500958)),5)
})
test('a change of footprint, address or source height invalidates the estimate',()=>{
  const b=block(164372364)
  for(const patch of [{height:16},{levels:4},{number:'7'},{type:'school'},{p:block(138150860).p}]){
    assert.equal(estimatedFloors({...b,...patch}),undefined)
  }
  assert.equal(estimatedFloors(block(138150860)),undefined)
  assert.equal(estimatedFloors(block(87138867)),undefined)
})
test('floor bands leave ambiguous ratios, unsupported rates and mixed stock alone',()=>{
  assert.equal(floorBand(175.10775,1.1),2)
  assert.equal(floorBand(101.00417,2.2),undefined)
  assert.equal(floorBand(67.50530,4.56),undefined)
  assert.equal(floorBand(67.50530,8),undefined)
  assert.equal(floorBand(67.50530,5.7),9)
})

test('Divnohorska uses exactly two stairs on the long side by the access road',async()=>{
  const {pairedStairs}=await import('../src/residential.ts')
  for(const id of [164372364,164372284,164372296]){
    const b=block(id)
    const stairs=b.p.flatMap((a,i)=>pairedStairs(b,a,b.p[(i+1)%4])??[])
    assert.equal(stairs.length,2)
    assert.ok(stairs[1]-stairs[0]>12)
    assert.deepEqual(pairedStairs(b,b.p[1],b.p[0]),stairs)
    assert.equal(pairedStairs({...b,entrances:[b.p[0]]},b.p[0],b.p[1]),undefined)
  }
})

test('recognise only orthogonal low apartment wings with credible depths',async()=>{
  const {roofWings}=await import('../src/residential.ts')
  for(const id of [164433974,164433985]){
    const wings=roofWings(block(id).p)
    assert.equal(wings.length,2)
    for(const wing of wings)assert.ok(wing.depth>12&&wing.depth<15)
  }
  assert.equal(roofWings([[0,0],[10,0],[22,20],[0,5]]).length,0)
})

test('every reviewed address maps to exactly one current footprint',async()=>{
  const {readings}=await import('../src/housingReadings.ts')
  const active=buildings.filter(b=>estimatedFloors(b))
  assert.equal(readings.size,85)
  // Central 25 uses the photo and listing estimate, outside the heating register.
  const sourcesById=new Set([...readings.keys(),117092395])
  assert.equal(active.length,sourcesById.size)
  assert.deepEqual(new Set(active.map(b=>b.id)),sourcesById)
  const sources=new Set<string>()
  for(const [id,[,,,rate,year,page,row]] of readings){
    assert.ok(rate>0&&[2024,2025].includes(year)&&page>=2&&page<=51&&row>0)
    const key=year+'/'+row
    assert.ok(!sources.has(key),key)
    sources.add(key)
    const b=block(id)
    assert.notEqual(estimatedFloors(b),b.type==='apartments'?5:2)
  }
})
