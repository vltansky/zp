import assert from 'node:assert/strict'
import {test} from 'node:test'
import {landingCollisionReach,landingPackRadius,landingPacks,mapApproach,predictedTile} from '../src/districtTravel.ts'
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
