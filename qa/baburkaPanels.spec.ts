import assert from 'node:assert/strict'
import {test} from 'node:test'
import {paintedPlinth} from '../src/groundCoats.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {observations} from '../src/surveyBuildings.ts'
import {packedWorld} from './packedWorld.ts'

test('Baburka blocks use the panel finish seen in August 2016 in game and survey',()=>{
  for(const id of [1380354175,6430167,200241784,200241809,200241821,200241827,99860863,200241855,99145189,310983687,
    200241898,200241788,200241824,1330759876,112260620,112167212,98977354,102808893,99145203,99145215]){
    const building=packedWorld.world.city.buildings.find(b=>b.id===id)
    assert.ok(building,String(id))
    const style=buildingStyle(building),record=observations(id)
    assert.equal(style.levels,id===99145203||id===99145215?5:9,String(id))
    assert.equal(style.block,'panel',String(id))
    assert.equal(record.wall,style.block,String(id))
    assert.equal(record.captured,'2016-08',String(id))
  }
})

test('the photographed end walls still face their source cameras',()=>{
  for(const [id,edge,x,z,width] of [[112167212,1,-6315.31,2487.65,11.24],[112260620,3,-6308,2316,13.62],[98977354,0,-4357.85,3759.1,15.32]]){
    const {p}=packedWorld.world.city.buildings.find(b=>b.id===id)!
    const [a,b]=p[edge],[c,d]=p[(edge+1)%p.length]
    assert.ok(Math.abs(Math.hypot(c-a,d-b)-width)<.1)
    assert.ok((x-a)*(d-b)-(z-b)*(c-a)>0)
  }
})

test('Baburka wall survey distinguishes the painted base from the panels above it',()=>{
  const groups=[
    [5,[99145218]],
    [9,[112067850,112067855,112167214,112313139,200241902,112167213,112260616,51014146,6152833,310983658,112067836,1541094823]],
    [10,[98977342,51014136,51014137,51014138,50884889,310983659]],
  ] as const
  for(const [levels,ids] of groups)for(const id of ids){
    const style=buildingStyle(packedWorld.world.city.buildings.find(b=>b.id===id)!)
    assert.equal(style.levels,levels,String(id))
    assert.equal(style.block,'panel',String(id))
    assert.equal(observations(id).wall,'panel',String(id))
  }
  assert.equal(observations(200241930).wall,undefined)
  for(const [id,edge,tone] of [[112260616,4,0x636d77],[200241930,3,0x983f32],[1541094823,1,0x366488]]){
    const {p}=packedWorld.world.city.buildings.find(b=>b.id===id)!
    for(let i=0;i<p.length;i++)assert.equal(paintedPlinth(id,i),i===edge?tone:undefined,String(id))
  }
})
