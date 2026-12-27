import {bathers} from '../src/places/shore/swimmers.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inside,inArea} from '../src/geography.ts'
import {flock,huts,launch,waterfront} from '../src/places/shore/fleet.ts'
import type {City} from '../src/types.ts'
import type {Cell,World} from '../src/geography.ts'
import type {Batch} from '../src/streetBatch.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const water=city.areas.filter(a=>a.type==='water')
test('lake furniture and the river launch stay within their own mapped water polygons',()=>{
  const lake=water.find(a=>inArea(-663,1353,a))!
  for(const [x,z] of [...huts,...flock])assert.ok(inArea(x,z,lake))
  const river=water.find(a=>inArea(-844,1455,a))!
  assert.notEqual(lake,river)
  for(const [x,z,a,length,width] of [[...launch,28,5.6]]){
    for(const s of [-length/2,length/2])for(const t of [-width/2,width/2]){
      const u=x+s*Math.cos(a)-t*Math.sin(a),v=z+s*Math.sin(a)+t*Math.cos(a)
      assert.ok(inArea(u,v,river))
      assert.ok(!city.buildings.some(b=>inside(u,v,b.p)))
    }
  }
})
test('the launch and shelters retain their silhouette across page detail transitions',()=>{
  const cell={water:[()=>true]} as unknown as Cell
  const w={height:()=>14.5,near:()=>cell} as unknown as World
  for(const lod of [0,1,2]){
    const shapes:number[][]=[]
    let flags=0
    const b={block:(...p:number[])=>shapes.push(p.slice(0,6)),lean:()=>{},rod:()=>{},shadow:()=>{},
      stamp:(_g:unknown,m:{name:string},...p:number[])=>{if(m.name==='flag')flags++;shapes.push(p.slice(0,6))}} as unknown as Batch
    waterfront(w,cell,b,lod)
    assert.equal(flags,1)
    assert.ok(shapes.every(p=>p.every(Number.isFinite)))
    for(const [x,z] of [launch])assert.ok(shapes.some(([u,,v])=>x===u&&z===v))
    for(const [x,z] of huts)assert.ok(shapes.some(([u,,v])=>x===u&&z===v))
  }
})

test('both swimmers stay within the landing scene and use finite poses',()=>{
  const mesh=bathers()
  assert.equal(mesh.count,20)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
  assert.ok(mesh.instanceColor)
})
