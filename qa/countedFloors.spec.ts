import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'
import {countedFloors} from '../src/countedFloors.ts'
import {applyFloorGuesses,floorGuesses} from '../src/floorGuess.ts'
import {inside} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

const read=():City=>JSON.parse(readFileSync('data/city.json','utf8'))

test('every counted building is drawn with its counted storeys',()=>{
  const city=read(),raw=new Map(read().buildings.map(b=>[b.id,b]))
  applyFloorGuesses(city.buildings)
  const drawn=new Map(city.buildings.map(b=>[b.id,b]))
  for(const [id,floors] of countedFloors){
    const b=raw.get(id)
    assert.ok(b,`${id} is not in the snapshot`)
    assert.ok(b.levels==null&&b.height==null,`${id} now has a mapped count, drop it from the list`)
    assert.equal(buildingStyle(drawn.get(id)!).levels,floors,String(id))
  }
})

test('the roof under the helicopter and the staggered block ahead on Istorychna are both nine storeys',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  const roof=buildings.find(b=>inside(3833,-4508,b.p))!
  assert.equal(roof.id,311086484)
  assert.equal(roof.number,'38-А')
  const next=buildings.find(b=>b.id===311086238)!
  assert.equal(next.number,'38')
  assert.equal(roof.levels,9)
  assert.equal(buildingStyle(next).levels,9)
})

test('both parts of Istorychna 40 meet along one five-storey brick wall',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  const west=buildings.find(b=>b.id===311086279)!
  const east=buildings.find(b=>inside(3764,-4546,b.p))!
  assert.equal(east.id,893126049)
  assert.deepEqual(west.p.slice(1,3),[east.p[0],east.p[3]])
  const a=buildingStyle(west),b=buildingStyle(east)
  assert.equal(a.levels,5)
  assert.equal(b.levels,5)
  assert.ok(a.brick&&b.brick)
  assert.equal(a.rise,b.rise)
  assert.equal(a.tint,b.tint)
})

test('counts leave the neighbours guesses alone',()=>{
  const city=read(),before=floorGuesses(read().buildings)
  applyFloorGuesses(city.buildings)
  for(const b of city.buildings)assert.equal(b.guess,before.get(b.id),String(b.id))
})

test('Kozacha 47 and 49 are nine-storey panel blocks, with 49-А counted separately',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  for(const [id,number] of [[143232593,'47'],[529210791,'49']] as const){
    const house=buildings.find(b=>b.id===id)!
    assert.equal(house.number,number)
    const style=buildingStyle(house)
    assert.equal(style.levels,9)
    assert.equal(style.block,'panel')
  }
  assert.ok(!countedFloors.has(529210793))
})

test('Amatorska retains nine storeys across both later address splits',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  const row=[530772047,311086423,1384451691].map(id=>buildings.find(b=>b.id===id)!)
  assert.deepEqual(row.map(b=>b.number),['52','50','28-А'])
  for(const [i,b] of row.entries()){
    assert.equal(buildingStyle(b).levels,9)
    if(i)assert.deepEqual(row[i-1].p.slice(2).reverse(),b.p.slice(0,2))
  }
})

test('the Perspektyvna block has two floors including both smaller houses',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  const houses=[311086312,311086478,311086590,311086507,311086344,1451573401,1451573404]
  for(const id of houses){
    assert.equal(buildingStyle(buildings.find(b=>b.id===id)!).levels,2,String(id))
  }
})

test('the two flights over Radiatorna identify different roofs and counts',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  for(const [x,z,number,floors] of [[3391,-4608,'50',9],[3351,-4558,'48',5]] as const){
    const roofs=buildings.filter(b=>inside(x,z,b.p))
    assert.deepEqual(roofs.map(b=>b.number),[number])
    assert.equal(buildingStyle(roofs[0]).levels,floors)
  }
})

test('the flight over Pavlokichkaska 31 identifies the nine-storey slab',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  const roofs=buildings.filter(b=>inside(3982,-4487,b.p))
  assert.deepEqual(roofs.map(b=>b.id),[311086621])
  assert.equal(roofs[0].number,'31')
  assert.equal(buildingStyle(roofs[0]).levels,9)
})

test('Pryvokzalna 7 rises above the single-storey hall to its east',()=>{
  const {buildings}=read()
  applyFloorGuesses(buildings)
  const dorm=buildings.find(b=>b.id===214149935)!
  const hall=buildings.find(b=>b.id===353915984)!
  assert.equal(dorm.number,'7')
  assert.equal(buildingStyle(dorm).levels,9)
  assert.equal(buildingStyle(hall).levels,1)
})
