import assert from 'node:assert/strict'
import {test} from 'node:test'
import {landingCollisionReach,landingPackRadius,landingPacks,mapApproach,predictedTile} from '../src/districtTravel.ts'
import {gzipSync} from 'node:zlib'
import {DistrictPacks} from '../src/districtPacks.ts'
import type {World} from '../src/geography.ts'
import {key,size} from '../src/grid.ts'

// Keep this independent of downloads, with the same 8×8 grid for each profile.
const region=(i:number,j:number)=>`${Math.floor((i+4)/8)}_${Math.floor((j+8)/8)}`

test('prefetch looks ahead of moving players, including when reversing or drifting',()=>{
  assert.equal(predictedTile(0,0,0,0),undefined)
  assert.equal(predictedTile(0,0,.01,-.01),undefined)
  assert.deepEqual(predictedTile(380,-400,50,0),{i:5,j:-4})
  assert.deepEqual(predictedTile(-375,-400,-50,0),{i:-6,j:-4})
  const nearCorner=predictedTile(430,-875,100,-100)!
  assert.equal(region(nearCorner.i,nearCorner.j),'1_-1')
  const fast=predictedTile(0,0,1000,0)!
  assert.equal(fast.i,4,'a long lookahead never skips the next district')
})

test('the map touches every district necessary for a click and its nearby road fallback',()=>{
  const radius=landingPackRadius+Math.ceil(mapApproach/size)
  assert.ok(landingCollisionReach<size)
  for(let i=-21;i<=26;i++)for(let j=-29;j<=18;j++){
    const planned=landingPacks(new Set([key(i,j)]),region)
    const ids=new Set(planned.map(({i,j})=>region(i,j))),needed=new Set<string>()
    for(let x=i-radius;x<=i+radius;x++)for(let z=j-radius;z<=j+radius;z++)needed.add(region(x,z))
    assert.deepEqual(ids,needed,`cover landing from ${i},${j}`)
    assert.ok(ids.size<5)
  }
})

test('overlapping visible tiles enqueue a shared pack once',()=>{
  const required=new Set([key(3,-1),key(4,0),key(5,1),key(6,2)])
  const combined=landingPacks(required,region).map(({i,j})=>region(i,j))
  assert.deepEqual(new Set(combined),new Set(['0_0','0_1','1_0','1_1']))
  assert.equal(combined.length,4)
})

test('travel warms a missing neighbouring pack before the owner changes on either axis',async t=>{
  const calls:string[]=[]
  const empty=gzipSync('[]')
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    calls.push(url)
    return new Response(empty)
  })
  // Hrebelna at the west seam, then the other three directions. In each
  // case the centre tile still belongs to the currently loaded district.
  for(const [x,z,vx,vz,missing] of [
    [-2193,-2650,-3,0,'-3_-2'],
    [190,-456,3,0,'1_0'],
    [0,-752,0,-3,'0_-1'],
    [0,-302,0,3,'0_1'],
  ] as const){
    const start={i:Math.floor(x/size),j:Math.floor(z/size)}
    const next=predictedTile(x,z,vx,vz)!
    assert.equal(region(start.i,start.j),region(next.i,next.j))
    const world={city:{regions:{[missing]:missing}}} as unknown as World
    const packs=new DistrictPacks(world,()=>{})
    assert.ok(packs.ready(start))
    assert.ok(!packs.ready(next))
    calls.length=0
    const first=packs.prefetch(next)
    assert.ok(first)
    assert.equal(packs.prefetch(next),first)
    await first
    assert.deepEqual(calls,[missing])
    assert.ok(packs.ready(next))
    assert.equal(packs.prefetch(next),undefined)
  }
})

test('a diagonal prediction starts one download and leaves the rest to visible demand',async t=>{
  const empty=gzipSync('[]'),calls:string[]=[]
  t.mock.method(globalThis,'fetch',async(url:string)=>{
    calls.push(url)
    return new Response(empty)
  })
  const ids=['1_0','0_1','1_1']
  const world={city:{regions:Object.fromEntries(ids.map(id=>[id,id]))}} as unknown as World
  const packs=new DistrictPacks(world,()=>{})
  const target={i:3,j:-2}
  await packs.prefetch(target)
  assert.equal(calls.length,1)
  assert.equal(packs.ready(target),false)
  await packs.request(target)
  assert.deepEqual(calls.sort(),ids.sort())
  assert.ok(packs.ready(target))
})
