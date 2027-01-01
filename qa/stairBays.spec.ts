import {test} from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {clearThreshold,entryOffsets,entryParity,facadeEntry,stairBays} from '../src/stairBays.ts'
import {courtyardDoors} from '../src/places/scenery/courtyardDoors.ts'
import {windowCount} from '../src/buildingStyle.ts'
import {clockwise} from '../src/storefronts.ts'
import type {Point} from '../src/types.ts'

test('a centred stair on an even grid keeps windows, balcony slabs and belts clear on both sides',()=>{
  for(const width of [16.98,22.9,24.38]){
    const bays=stairBays(width,Math.floor(width/3.44),[width/2])
    assert.ok(bays)
    const entries=bays.filter(v=>v.entry)
    assert.deepEqual(entries.map(v=>v.x),[width/2])
    const windows=bays.filter(v=>!v.entry)
    assert.ok(windows.length>=4)
    for(const {x,span} of windows){
      assert.ok(Math.abs(x-width/2)-span/2>=1.399)
      assert.ok(windows.some(v=>Math.abs(v.x+x-width)<1e-7))
    }
  }
})

test('surveyed stairs own their coordinates, independent of node order',()=>{
  const points=[46.8,8.7,26.3]
  const bays=stairBays(61,19,points)!
  assert.deepEqual(bays.filter(v=>v.entry).map(v=>v.x),[8.7,26.3,46.8])
  assert.equal(points[0],46.8)
  for(const [i,b] of bays.entries()){
    assert.ok(b.x-b.span/2>=-1e-7&&b.x+b.span/2<=61.00001)
    if(i)assert.ok(b.x-b.span/2>=bays[i-1].x+bays[i-1].span/2-1e-7)
  }
  assert.equal(stairBays(30,8,[]),undefined)
  assert.equal(stairBays(30,8,[.42]),undefined)
  assert.equal(stairBays(30,8,[7,8]),undefined)
})

test('a generated doorway needs a pedestrian corridor all the way beyond the step',()=>{
  for(const [u,v] of [[1,0],[0,-1],[-.6,.8]]){
    for(const depth of [.46,.84,1.2,1.77]){
      const x=4-v*depth,z=7+u*depth
      assert.ok(!clearThreshold(4,7,u,v,(a,b,r)=>Math.hypot(a-x,b-z)<r))
      assert.ok(clearThreshold(4,7,u,v,(a,b,r)=>Math.hypot(a-x-.4*u,b-z-.4*v)<r))
    }
  }
  let calls=0
  assert.ok(clearThreshold(0,0,1,0,()=>{calls++;return false}))
  assert.equal(calls,1)
})

test('an opening on a shared corner belongs to the start of the next wall',()=>{
  const f={x:3,z:4,u:0,v:1,length:6}
  assert.deepEqual(entryOffsets(f,[[3,4],[3.28,7],[3.3,8],[3,10]]),[0,3])
  assert.deepEqual(entryOffsets({...f,z:10},[[3,10]]),[0])
})

test('fallback stair doors follow the long walls, whichever vertex the ring starts on',()=>{
  const slab:Point[]=[[0,0],[60,0],[60,12],[0,12]]
  const turned:Point[]=[slab[1],slab[2],slab[3],slab[0]]
  assert.equal(entryParity(slab),0)
  assert.equal(entryParity(turned),1)
  // An even wall that already holds a door keeps it, so no drawn door moves.
  assert.equal(entryParity([[0,0],[18,0],[18,40],[0,40]]),0)
  const count=windowCount('apartments',5,60)
  assert.ok(Array.from({length:count},(_,i)=>i).some(i=>facadeEntry(count,i,1,turned)))
})

// Issue #25: Zhabotynskoho 27 and 16 drew no stair door on any wall because
// their long walls sit on odd OSM edges. Every unplanned numbered slab with a
// wall long enough for a door now gets one in the renderer's fallback bays.
test('every unplanned numbered apartment slab with a door-length wall draws a fallback door',()=>{
  const {city,world}=surveyWorld
  const missing:number[]=[]
  let checked=0
  for(const b of city.buildings){
    if(b.type!=='apartments'||!b.number||(b.levels??5)<3||world.doors.get(b)?.length)continue
    const ring=clockwise(b.p),levels=b.levels??5
    const counts=ring.map((a,i)=>{const e=ring[(i+1)%ring.length];return windowCount('apartments',levels,Math.hypot(e[0]-a[0],e[1]-a[1]))})
    if(Math.max(...counts)<5)continue
    checked++
    if(!counts.some((n,edge)=>Array.from({length:n},(_,i)=>i).some(i=>facadeEntry(n,i,edge,ring))))missing.push(b.id)
  }
  assert.ok(checked>200,`checked ${checked}`)
  assert.deepEqual(missing,[])
  for(const id of [164362733,164356382])assert.ok(!world.doors.get(city.buildings.find(b=>b.id===id)!)?.length)
})

test('an inferred entrance near the pier needs dry clearance beyond its last step',()=>{
  const {city,world}=surveyWorld
  const b=city.buildings.find(b=>b.id===1434634359)!
  const ring=clockwise(b.p),edge=ring.indexOf(b.p[0])
  const [x,z]=ring[edge],[endX,endZ]=ring[(edge+1)%ring.length]
  const width=Math.hypot(endX-x,endZ-z),u=(endX-x)/width,v=(endZ-z)/width
  const count=windowCount(b.type,2,width)
  assert.ok(facadeEntry(count,2,edge,ring))
  const d=width*2.5/count
  const bay=[x+u*d,z+v*d,u,v] as const
  const blocked=(a:number,c:number,r:number)=>world.wall(a,c,r)
  assert.ok(clearThreshold(...bay,blocked))
  assert.ok(!clearThreshold(...bay,blocked,(a,c)=>world.wet(a,c)))
  assert.ok(clearThreshold(...bay,blocked,()=>false))
})

test('oblique walls leave shared entrance vertices to the following wall',()=>{
  let checked=0
  for(const b of surveyWorld.city.buildings){
    if(!b.entrances?.length)continue
    const ring=clockwise(b.p)
    for(const [i,point] of ring.entries()){
      if(!b.entrances.some(([x,z])=>x===point[0]&&z===point[1]))continue
      const offsets=([x,z]:Point,[a,c]:Point)=>{
        const length=Math.hypot(a-x,c-z)
        return entryOffsets({x,z,u:(a-x)/length,v:(c-z)/length,length},[point])
      }
      assert.deepEqual(offsets(ring[(i+ring.length-1)%ring.length],point),[],String(b.id))
      const start=offsets(point,ring[(i+1)%ring.length])
      assert.ok(start.length===1&&start[0]===0,String(b.id))
      checked++
    }
  }
  assert.ok(checked>=5)
})

const surveyedWalls:[number,[number,number][]][]=[
  [49037905,[[2,1]]],[167623488,[[1,1]]],
  [378139146,[[0,5]]],[154159409,[[3,7]]],
  [840166621,[[1,3]]],[840166620,[[1,4]]],[840166619,[[1,4]]],
  [162285921,[[2,8],[3,3]]],
]
for(const [id,walls] of surveyedWalls)test('only the surveyed walls have doors at '+id,()=>{
  const {world}=surveyWorld
  const b=world.city.buildings.find(b=>b.id===id)!
  assert.equal(courtyardDoors(b),b)
  const doors=id===49037905||id===167623488?b.entrances!:world.doors.get(b)!.map(d=>d.p)
  assert.equal(doors.length,walls.reduce((sum,[,n])=>sum+n,0))
  for(const [wall,count] of walls){
    const [x,z]=b.p[wall],[endX,endZ]=b.p[(wall+b.p.length-1)%b.p.length]
    const length=Math.hypot(endX-x,endZ-z),u=(endX-x)/length,v=(endZ-z)/length
    const offsets=entryOffsets({x,z,u,v,length},doors)
    assert.equal(offsets.length,count)
    for(const t of offsets){
      const a=x+t*u,c=z+t*v
      assert.ok(clearThreshold(a,c,u,v,(x,z,r)=>world.wall(x,z,r)))
      assert.ok(world.wall(a+v,c-u,.32))
    }
  }
})
