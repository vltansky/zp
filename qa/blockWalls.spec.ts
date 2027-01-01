import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle,photographedWall,windowCount} from '../src/buildingStyle.ts'
import {denseColumns,meanWidth} from '../src/blockFittings.ts'
import {groundCoat,groundCoats,paintedPlinth} from '../src/groundCoats.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const {buildings}:City=surveyCity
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
  const corner=buildingStyle(buildings.find(b=>b.id===161851491)!)
  assert.equal(corner.block,'render')
  assert.equal(corner.tint,0xe2ada5)
  assert.equal(corner.levels,5)
  const poshtova=buildingStyle(buildings.find(b=>b.id===734622855)!)
  assert.equal(poshtova.block,'brick')
  assert.equal(poshtova.tint,0xbb8263)
  assert.equal(poshtova.levels,12)
  const pisky=buildingStyle(buildings.find(b=>b.id===112787644)!)
  assert.equal(pisky.block,'panel')
  assert.equal(pisky.tint,0xdbc392)
  assert.equal(pisky.levels,9)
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
  // The photographed upper block of the fire hall is the only named site.
  assert.deepEqual(low.filter(({b})=>b.name).map(({b,s})=>[b.id,b.amenity,s.block,photographedWall.get(b.id)]),
    [[303929126,'fire_station','brick','brick']])
  // Unnumbered buildings enter this group only if their wall was observed.
  for(const {b} of low)assert.ok(b.number||photographedWall.has(b.id),String(b.id))
})

test('painted ground floors sit on street walls, never on the yard side',()=>{
  assert.equal(groundCoats.size,12)
  assert.equal(groundCoat(112577456,2)?.grooved,true)
  assert.equal(groundCoat(112577456,0),undefined)
  for(const [id,coat] of groundCoats){
    const b=buildings.find(b=>b.id===id)!
    assert.equal(buildingStyle(b).block,id===112577456?'render':'brick',String(id))
    const length=(i:number)=>Math.hypot(...b.p[i].map((v,k)=>v-b.p[(i+1)%b.p.length][k]) as [number,number])
    for(const edge of coat.edges)assert.ok(length(edge)>4,`${id} edge ${edge}`)
    // At least one long wall, the yard, keeps its own finish.
    assert.ok(b.p.some((_,i)=>length(i)>20&&!groundCoat(id,i)),String(id))
  }
  assert.equal(groundCoat(60908485,1),undefined)
  assert.equal(paintedPlinth(162939759,3),0x6e514b)
  assert.equal(paintedPlinth(1,0),undefined)
})
test('Peremohy 49 and 55 are painted panels, not brick',()=>{
  for(const id of [122371491,47497174])assert.equal(buildingStyle(buildings.find(b=>b.id===id)!).block,'panel')
})

test('the high-rise rows around Rubana use panels unless a wall is documented',()=>{
  const rows=buildings.filter(b=>b.type==='apartments'&&(b.levels===9||b.levels===10)&&!b.material&&!b.colour&&
    b.p.every(([x,z])=>x>=-7700&&x<=-6300&&z>=1000&&z<=2400))
  assert.ok(rows.length>=45)
  assert.deepEqual(rows.filter(b=>buildingStyle(b).block!=='panel').map(b=>b.id),[])
  const rubana=rows.find(b=>b.id===50884847)!
  assert.equal(buildingStyle({...rubana,material:'brick'}).brick,true)
})
