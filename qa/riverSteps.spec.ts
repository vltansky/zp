import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {krutSections,krutWall} from '../src/krutTowerPlan.ts'
import {riverSteps} from '../src/riverSteps.ts'
import {skylineWalls} from '../src/riverSkyline.ts'
import type {City,Point} from '../src/types.ts'
const {buildings}:City=JSON.parse(readFileSync('data/city.json','utf8'))
const original=buildings.filter(b=>b.id===164447514)
test('the river facade is stepped in the horizon mesh and fits a single footprint',()=>{
  assert.equal(original.length,1)
  const {positions,indices}=skylineWalls(original,()=>0)
  const heights=new Set(Array.from(positions).filter((_,i)=>i%3===1))
  const expected=[-1.37,...[43.36,49.46,61.66].flatMap(y=>[y,y+.065,y+.065+2.42])]
  assert.deepEqual([...heights].sort((a,b)=>a-b),expected.map(Math.fround))
  assert.ok(indices.length/3<70)
  assert.ok(positions.every(Number.isFinite))
})
test('all three shells preserve the ground outline without duplicate walls',()=>{
  const area=(ring:Point[])=>ring.reduce((a,[x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    return a+x*v-u*z
  },0)/2
  const tiers=krutSections(original[0],()=>0)!
  assert.deepEqual(tiers.map(t=>t.levels),[14,16,20])
  assert.ok(tiers.every(t=>area(t.ring)<0))
  assert.ok(Math.abs(tiers.reduce((s,t)=>s+area(t.ring),0)+area(original[0].p))<.001)
  const perimeter=tiers.flatMap(t=>t.ring.filter((_,i)=>{const wall=krutWall(tiers,t,i);return wall&&wall.kind!=='party'}))
  assert.equal(new Set(perimeter).size,12)
  assert.equal(perimeter.length,12)
})

test('Gagarina keeps the original rectangular footprint and a high avenue corner',()=>{
  const b=buildings.find(b=>b.id===119892507)!
  const parts=riverSteps(b)!
  assert.equal(parts.length,3)
  assert.ok(parts[0].floors<parts[1].floors&&parts[1].floors<parts[2].floors)
  assert.ok(parts[2].ring.includes(b.p[1])&&parts[2].ring.includes(b.p[2]))
  const area=(r:Point[])=>r.reduce((s,[x,z],i)=>s+x*r[(i+1)%r.length][1]-z*r[(i+1)%r.length][0],0)/2
  assert.ok(Math.abs(parts.reduce((s,t)=>s+area(t.ring),0)+area(b.p))<.001)
})

test('avenue glazing uses only the twelve window cells, including on distant facades',async()=>{
  const {avenueStack}=await import('../src/gagarina.ts')
  const tiles=new Set<number>()
  for(const lod of [0,1,2])for(const length of [12,24]){
    const face={length,batches:{},panel(){},box(){},poly(){},
      pane(...args:number[]){tiles.add(args[5])}}
    avenueStack(face as unknown as Parameters<typeof avenueStack>[0],0,-1,50,16,lod,length===12)
  }
  assert.ok(tiles.size>1)
  assert.deepEqual([...tiles].filter(i=>i>=12),[])
})
