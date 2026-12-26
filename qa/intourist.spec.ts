import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {importSource} from './mount.mjs'

const {batches,place,World,hotelId,podiumId}=await importSource(`
  export {World} from './src/geography.ts'
  export {batches} from './src/masonry.ts'
  export {hotelId,podiumId} from './src/outlines.ts'
  export {place} from './src/places/intourist.ts'`)
const city=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const hooks=new Map(place.buildings)
const ring=(id:number)=>world.city.buildings.find((b:{id:number})=>b.id===id).p
const clockwise=(p:number[][])=>p.reduce((s,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return s+x*v-z*u},0)>0?[...p].reverse():p

test('the glass podium continues the tower, clear of the avenue, the lane and the next hotel',()=>{
  const tower=ring(hotelId),podium=ring(podiumId)
  assert.equal(podium.filter((p:number[])=>tower.some((q:number[])=>Math.hypot(p[0]-q[0],p[1]-q[1])<.01)).length,2)
  const {edge,d}=world.street(...podium[2] as [number,number])
  assert.ok(!edge||d>edge.r.w/2+1)
  assert.ok(world.wall(2064,1172,.2)&&!world.wall(2075,1166,.2))
})

test('loggias face the boulevard, facets the avenue, at every distance',()=>{
  const start=ring(hotelId).findIndex(([x,z]:number[])=>Math.hypot(x-2023.26,z-1224.84)<.1)
  const p=clockwise(ring(hotelId))
  assert.ok(start>=0)
  const from=p.findIndex(([x,z])=>Math.hypot(x-2023.26,z-1224.84)<.1),loop=[...p.slice(from),...p.slice(0,from)]
  for(const lod of [0,1,2]){
    const b=batches()
    assert.equal(hooks.get(hotelId).facade({b,ring:loop,top:122,bottom:83,lod,elevation:()=>83}),true)
    assert.ok(b.plain.positions.every(Number.isFinite)&&b.glass.positions.every(Number.isFinite))
    assert.ok(b.plain.indices.length/3<[52000,30000,9000][lod],'triangles '+b.plain.indices.length/3)
  }
})
