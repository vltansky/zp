import test from 'node:test'
import assert from 'node:assert/strict'
import {Facades} from '../src/wallShade.ts'
import {wallMaps} from '../src/wallMaps.ts'
import {WallCache} from '../src/wallCache.ts'

function build(cache?:WallCache,seed=1,ledge=2,x=3,limit=1024){
  const atlas=new Facades(0,limit)
  const surface={positions:[0,0,0]}
  const wall=atlas.face(25,0,12,.5,.6,true,false)
  wall.vertex(surface,x,4,0)
  wall.box(ledge,5,1,.2,.45,.45)
  wall.wear={seed,finish:'render'}
  const {texture,coordinates}=wallMaps(atlas,cache)!
  return {pixels:texture.image.data,uv:coordinates.get(surface)!}
}

test('each transfer owns its pixels and each rebuild owns its UVs',()=>{
  const cache=new WallCache(1<<20)
  const a=build(cache)
  const before=structuredClone(a.pixels,{transfer:[a.pixels.buffer]})
  const b=build(cache,1,2,6)
  assert.equal(cache.hits,1)
  assert.deepEqual(b.pixels,before)
  assert.notDeepEqual(a.uv,b.uv)
  b.pixels.fill(0)
  assert.deepEqual(build(cache).pixels,before)
})

test('same-size geometry edits, paint changes and texture caps reject old shading',()=>{
  const cache=new WallCache(1<<20)
  build(cache)
  for(const [seed,ledge,limit] of [[1,3,1024],[2,3,1024],[2,3,128]]){
    assert.deepEqual(build(cache,seed,ledge,3,limit),build(undefined,seed,ledge,3,limit))
  }
  assert.equal(cache.hits,0)
})

test('oversized charts bypass storage and same-size replacements stay bounded',()=>{
  const tiny=new WallCache(10)
  build(tiny);build(tiny)
  assert.equal(tiny.bytes,0)
  const cache=new WallCache(35_000)
  for(let i=0;i<20;i++)build(cache,i)
  assert.ok(cache.bytes>0&&cache.bytes<=35_000)
  build(cache,19)
  assert.equal(cache.hits,1)
})
