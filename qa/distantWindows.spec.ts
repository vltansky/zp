import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MeshStandardMaterial} from 'three'
import {apartmentPane,DistantWindows,occupied,skyline} from '../src/distantWindows.ts'

test('distant panes align with floor and bay coordinates and leave adjacent quads untouched',()=>{
  const grids=new DistantWindows()
  grids.wall(4,11,9,3.05,.65,1.57/3.2,154244042)
  const data=grids.pack(12)
  assert.ok(data.slice(0,16).every(x=>!x))
  assert.ok(data.slice(32).every(x=>!x))
  for(let i=0;i<4;i++){
    const [u,v,width,seed]=data.slice(16+i*4,20+i*4)
    assert.equal(u,i===1||i===2?11:0)
    assert.ok(Math.abs(v*3.05-(i<2?.65:9*3.05+.66))<.00001)
    assert.ok(Math.abs(width*3.2-1.57)<.00001)
    assert.equal(seed,154244042%12)
  }
})

test('distant variants are shared across cells and isolated from near materials',()=>{
  const brick=new MeshStandardMaterial(),paint=new MeshStandardMaterial()
  assert.equal(skyline(brick),skyline(brick))
  assert.notEqual(skyline(brick),skyline(paint))
  assert.notEqual(skyline(brick).customProgramCacheKey(),brick.customProgramCacheKey())
})

test('regular apartment walls keep the lit fraction without lighting entire diagonals',()=>{
  let lit=0
  for(let seed=0;seed<12;seed++){
    let changes=0
    for(let bay=0;bay<24;bay++)for(let floor=1;floor<=12;floor++){
      const index=apartmentPane(seed,bay,floor)
      assert.ok(index>=0&&index<12)
      assert.equal(apartmentPane(seed+120000000,bay,floor),index)
      const on=occupied.has(index)
      if(on)lit++
      if(on!==occupied.has(apartmentPane(seed,bay+1,floor-1)))changes++
    }
    assert.ok(changes>24*12*.3,'seed '+seed+' has diagonal streaks')
  }
  assert.ok(Math.abs(lit/(12*24*12)-occupied.size/12)<.025)
})
