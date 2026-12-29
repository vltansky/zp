import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {importSource} from './mount.mjs'
import type {Building} from '../src/types.ts'

const {batches,cap,place,World}=await importSource(`
  export {World} from './src/geography.ts'
  export {batches} from './src/masonry.ts'
  export {cap} from './src/roofline.ts'
  export {place} from './src/places/hetmanska.ts'`)
const city=JSON.parse(readFileSync('data/city.json','utf8'))

test('only the surveyed three-storey bend gets the Hetmanska roof and shops, at every distance',()=>{
  const candidates=city.buildings.filter((b:Building)=>b.levels===3&&b.p.length===10&&!b.roof)
  assert.deepEqual(candidates.map((b:Building)=>b.id),[163553678,164372278,164433950,413658749,195056876])
  const [[id,{facade}]]=place.buildings
  assert.equal(id,164433950)
  const building=candidates.find((b:Building)=>b.id===id)
  const ring=building.p.slice().reverse()
  for(const lod of [0,1,2]){
    const b=batches()
    assert.equal(facade({b,building,ring,top:10,y:0,bottom:-.4,lod,cap}),true)
    const {positions:p,indices:t}=b.plain
    assert.ok(p.every(Number.isFinite))
    // First 84 indices belong to the hip roof. The pediment and the shop
    // signs of the street side survive all three distances.
    const street=p.filter((_:number,i:number)=>i>=50*3&&i%3===1)
    assert.ok(street.includes(10+2.3))
    assert.ok(b.sign.positions.length>0&&b.brick.positions.length>0)
    for(let i=0;i<84;i+=3){
      const a=3*t[i],c=3*t[i+1],d=3*t[i+2]
      assert.ok((p[c+2]-p[a+2])*(p[d]-p[a])>(p[c]-p[a])*(p[d+2]-p[a+2]))
    }
    for(let i=0;i<10;i++){
      assert.ok(Math.hypot(p[i*12]-ring[i][0],p[i*12+2]-ring[i][1])<.55)
      assert.equal(p[i*12+7],12.55)
    }
  }
})

test('street wall still blocks the player and the pavement stays open',()=>{
  const world=new World(city)
  for(const [x,z] of city.buildings.find((b:Building)=>b.id===164433950).p.slice(1,5)){
    assert.ok(world.wall(x,z,.24))
    assert.ok(!world.wall(x,z-1,.24))
  }
})
