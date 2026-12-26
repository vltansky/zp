import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildingStyle,windowCount} from '../src/buildingStyle.ts'
import {denseColumns,meanWidth} from '../src/blockFittings.ts'
import type {City} from '../src/types.ts'

const {buildings}:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const blocks=buildings.map(b=>({b,s:buildingStyle(b)})).filter(x=>x.s.block)

test('ordinary blocks are mostly bare brick at five storeys and concrete panel at nine',()=>{
  const share=(from:number,to:number,wall:string)=>{
    const group=blocks.filter(({s})=>s.levels>=from&&s.levels<=to)
    assert.ok(group.length>100,`only ${group.length} blocks`)
    return group.filter(({s})=>s.block===wall).length/group.length
  }
  assert.ok(Math.abs(share(5,8,'brick')-.75)<.06)
  assert.ok(Math.abs(share(9,30,'panel')-.65)<.08)
})
test('a mapped material or colour is never overruled',()=>{
  for(const {b} of blocks)assert.ok(!b.material&&!b.colour)
  for(const {s} of blocks)assert.equal(s.brick,s.block==='brick')
})
test('the blocks looked up on the street keep the wall they have there',()=>{
  const wall=(id:number)=>buildingStyle(buildings.find(b=>b.id===id)!).block
  assert.equal(wall(60908551),'brick')
  assert.equal(wall(163559971),'render')
  assert.equal(wall(335257865),'panel')
  for(const id of [88676130,60908585,115537703,164372379,138219143,184437844])assert.equal(wall(id),'brick')
})
test('windows stand closer than the walking graph counts, and leave wall between them',()=>{
  for(const w of [12,30,60])assert.ok(denseColumns(w)>=windowCount('apartments',5,w))
  assert.ok(meanWidth<2)
})
test('the center’s low blocks are brick even where the map only says building=yes',()=>{
  const low=blocks.filter(({b,s})=>b.type==='yes'&&s.levels>=3&&s.levels<=5)
  assert.ok(low.length>60,`only ${low.length} blocks`)
  assert.ok(low.filter(({s})=>s.block==='brick').length/low.length>.85)
  // Named offices, schools and clinics are not guessed. The works at Rekordna 26-А was seen.
  for(const {b} of low)assert.ok(!b.name&&(b.number||b.id===91234924))
})
