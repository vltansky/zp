import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {AddressIndex} from '../src/addressSearch.ts'
import {surveyWorld} from './surveyWorld.ts'

const {city,world}=surveyWorld
test('player names lead to the existing museum and two different culture halls',()=>{
  const index=new AddressIndex(JSON.parse(readFileSync('data/addresses.json','utf8')),city.places)
  for(const [alias,name] of [
    ['ПК Металургів','Будинок культури Металургів'],
    ['ДК Шевченка','Дім культури імені Т. Г. Шевченка'],
    ['Музей техніки Богуслаєва','Музей техніки'],
    ['Музей техніки Мотор Січ','Музей техніки']
  ]){
    const hit=index.search(alias)[0]
    assert.equal(hit?.label,name)
    assert.deepEqual(hit.target,index.search(name)[0].target)
  }
})

test('the museum faces the square at every detail level and leaves its approach open',async()=>{
  const {place,batches}=await importSource(`export {place} from './src/places/technologyMuseum.ts'
    export {batches} from './src/masonry.ts'`)
  const [[id,hooks]]=place.buildings
  const building=world.city.buildings.find(b=>b.id===id)!
  const roof=roofTop({height:()=>0},building)
  assert.equal(roofDeck(building,roof),undefined)
  assert.equal(roof.style.levels,2)
  const ring=building.p.slice().reverse()
  for(const lod of [0,1,2]){
    const b=batches()
    assert.ok(hooks.shell({b,building,ring,bottom:-1,y:0,lod,cap:()=>{}}))
    assert.ok(b.sign.positions.length>0)
    const apex=Math.max(...b.plain.positions.filter((_:number,i:number)=>i%3===1))
    assert.ok(apex>12&&apex<=roof.top)
    for(const buf of [b.plain,b.sign,b.stucco,b.glass])assert.ok(buf.positions.every(Number.isFinite))
    for(let k=0;k<b.sign.positions.length;k+=3){
      const [x,y,z]=b.sign.positions.slice(k,k+3)
      assert.ok(y>8&&y<10&&Math.abs(x-6209.37)<5&&Math.abs(z-3558.665)<3)
    }
  }
  for(const d of [1.5,3,6,9]){
    const x=6209.37-d*.505,z=3558.665-d*.863
    assert.ok(!world.wall(x,z,.32,world.height(x,z),true))
  }
})
