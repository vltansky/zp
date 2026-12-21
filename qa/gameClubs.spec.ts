import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importSource} from './mount.mjs'
import {gameClubs} from '../src/gameClubs.ts'
import type {City} from '../src/types.ts'

test('the three projecting signs stay above their own doors at every detail level',async()=>{
  const {place,batches}=await importSource(`
    export {place} from './src/places/gameClubs.ts'
    export {batches} from './src/masonry.ts'`)
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  for(const {name,host,p,stair} of gameClubs){
    const building=city.buildings.find(b=>b.id===host)!
    const {facade}=new Map<number,any>(place.buildings).get(host)
    const [x,z]=building.p[(stair.edge+1)%building.p.length],dx=p[0]-x,dz=p[1]-z,len=Math.hypot(dx,dz)
    for(const lod of [0,1,2]){
      const b=batches()
      assert.equal(facade({building,b,lod,elevation:()=>0,ring:building.p,y:0,top:20}),false)
      const vertices=b.sign.positions
      let corners=0
      for(let i=0;i<vertices.length;i+=3){
        const a=vertices[i]-p[0],y=vertices[i+1],c=vertices[i+2]-p[1]
        if(Math.hypot(a,c)<2.4&&y>2.9&&Math.abs((c*dx-a*dz)/len-1.31)<.003)corners++
      }
      assert.ok(corners>=4*name.length,`${name} LOD ${lod}`)
    }
  }
})

test('the shared Stalevariv block keeps the street parapet and club sign with one owner',async()=>{
  const {clubs,street,batches}=await importSource(`
    export {place as clubs} from './src/places/gameClubs.ts'
    export {place as street} from './src/places/stalevarivBlocks.ts'
    export {batches} from './src/masonry.ts'`)
  const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const building=city.buildings.find(b=>b.id===1434479416)!
  const entries=[...clubs.buildings,...street.buildings].filter(([id])=>id===building.id)
  assert.equal(entries.length,1)
  for(const lod of [0,1,2]){
    const b=batches()
    entries[0][1].facade({building,b,lod,elevation:()=>0,ring:building.p,y:0,top:20})
    assert.ok(b.sign.positions.length>0)
    assert.ok(b.plain.positions.some((v:number,i:number)=>i%3===1&&v>19))
  }
})
