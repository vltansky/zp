import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {skipEmptyPools} from '../src/emptyPools.ts'

function setup(){
  const calls:unknown[]=[]
  const renderer={info:{render:{frame:1}},linking:false,renderBufferDirect(...args:unknown[]){
    if(renderer.linking)throw new Error('linking')
    calls.push(args[4])
  }}
  skipEmptyPools(renderer as unknown as T.WebGLRenderer)
  const pool=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3)
  pool.count=0
  const draw=(object:T.Object3D=pool,scene:unknown={})=>{renderer.info.render.frame++;renderer.renderBufferDirect(0,scene,0,0,object)}
  return {renderer,calls,pool,draw}
}

test('an empty pool is prepared once, skipped, and refreshed now and then',()=>{
  const {calls,pool,draw}=setup()
  draw()
  assert.equal(calls.length,1)
  for(let i=0;i<128;i++)draw()
  assert.equal(calls.length,3)
  pool.count=1
  for(let i=0;i<5;i++)draw()
  assert.equal(calls.length,8)
})

test('a pool whose shader is still linking is tried again',()=>{
  const {renderer,calls,draw}=setup()
  renderer.linking=true
  assert.throws(()=>draw())
  renderer.linking=false
  draw()
  assert.equal(calls.length,1)
})

test('ordinary meshes and populated pools draw in both passes',()=>{
  const {calls,pool,draw}=setup(),mesh=new T.Mesh()
  pool.count=1
  for(let i=0;i<3;i++){draw(mesh);draw(mesh,null);draw(pool);draw(pool,null)}
  assert.equal(calls.length,12)
})

test('empty pools warm up and refresh the shadow and scene shaders separately',()=>{
  const {calls,pool,draw}=setup()
  draw()
  draw(pool,null)
  assert.equal(calls.length,2)
  for(let i=0;i<128;i++)draw(pool,null)
  assert.equal(calls.length,4)
  for(let i=0;i<128;i++)draw()
  assert.equal(calls.length,6)
})

test('custom refresh period spaces out empty pool re-warms on mobile',()=>{
  const calls:unknown[]=[]
  const renderer={info:{render:{frame:1}},renderBufferDirect(...args:unknown[]){calls.push(args[4])}}
  skipEmptyPools(renderer as unknown as T.WebGLRenderer,256)
  const pool=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3)
  pool.count=0
  const draw=()=>{renderer.info.render.frame++;renderer.renderBufferDirect(0,{},0,0,pool)}
  draw()
  assert.equal(calls.length,1)
  for(let i=0;i<256;i++)draw()
  assert.equal(calls.length,2)
})
