import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {turnShaders} from '../src/turnShaders.ts'

const sign=()=>new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({map:new T.Texture()}))
test('first turn prepares at most one variant per frame and skips duplicates and released pages',()=>{
  const a=sign(),b=sign(),c=sign(),d=sign()
  const car=new T.InstancedMesh(a.geometry,new T.MeshStandardMaterial({name:'Windows'}),1)
  const street=new T.Group().add(a,a.clone(),b,car)
  const removed=new T.Group().add(c)
  const scene=new T.Scene().add(street,removed)
  const pages=[{lod:0,group:street},{lod:1,group:removed},{lod:2,group:new T.Group().add(d)}]
  const calls:T.Mesh[]=[]
  const step=turnShaders(pages,scene,m=>m===b.material||m===car.material,m=>calls.push(m))
  step()
  assert.deepEqual(calls,[a])
  removed.removeFromParent()
  for(let i=0;i<100;i++)step()
  assert.deepEqual(calls,[a,car])
  assert.equal(car.instanceColor,null)
  assert.equal(street.children.length,4)
})
test('a dense district cannot keep warming forever',()=>{
  const group=new T.Group().add(...Array.from({length:90},sign))
  const scene=new T.Scene().add(group)
  let calls=0
  const step=turnShaders([{group,lod:0}],scene,()=>false,()=>calls++)
  for(let i=0;i<200;i++)step()
  assert.equal(calls,20)
})

test('scanning a dense page yields and does not resume after eviction',()=>{
  const group=new T.Group().add(...Array.from({length:100},()=>new T.Group()),sign())
  const scene=new T.Scene().add(group)
  const step=turnShaders([{group,lod:0}],scene,()=>false,()=>assert.fail('evicted street'))
  step()
  group.removeFromParent()
  step()
})
