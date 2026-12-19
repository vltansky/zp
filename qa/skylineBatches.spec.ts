import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SkylineBatches} from '../src/skylineBatches.ts'

const materials=[0,1,2].map(()=>new T.MeshStandardMaterial())
function page(){
  const group=new T.Group()
  for(const material of materials)for(let n=0;n<2;n++){
    const mesh=new T.Mesh(new T.PlaneGeometry(),material)
    mesh.receiveShadow=true
    group.add(mesh)
  }
  return group
}
const meshes=(g:T.Group)=>g.children as T.Mesh[]
const batches=(scene:T.Scene)=>scene.children.filter(o=>o instanceof T.BatchedMesh)

test('a zero budget batches one material bin per flush and keeps the cluster dirty until done',()=>{
  const scene=new T.Scene(),sky=new SkylineBatches(scene)
  const a=page(),b=page()
  sky.join(0,0,a);sky.join(1,0,b)
  const dirty=(sky as unknown as {dirty:Set<unknown>}).dirty
  for(let n=1;n<=3;n++){
    sky.flush(0)
    assert.equal(batches(scene).length,n)
    // Bins not yet batched keep drawing their own meshes.
    assert.equal([...meshes(a),...meshes(b)].filter(m=>m.visible).length,12-4*n)
  }
  assert.equal(dirty.size,1,'the cluster stays dirty until its last bin is batched')
  sky.flush(0)
  assert.equal(dirty.size,0)
  assert.equal(batches(scene).length,3)
})

test('an unlimited budget rebuilds a whole cluster in one call',()=>{
  const scene=new T.Scene(),sky=new SkylineBatches(scene)
  sky.join(0,0,page());sky.join(0,1,page())
  sky.flush()
  assert.equal(batches(scene).length,3)
})

test('leaving mid-rebuild restores the survivors and restarts the cluster',()=>{
  const scene=new T.Scene(),sky=new SkylineBatches(scene)
  const a=page(),b=page()
  sky.join(0,0,a)
  const leave=sky.join(1,0,b)
  sky.flush(0)
  assert.equal(batches(scene).length,1)
  leave()
  // Partial batches are gone and every survivor draws on its own again.
  assert.equal(batches(scene).length,0)
  assert.ok(meshes(a).every(m=>m.visible))
  sky.flush()
  assert.equal(batches(scene).length,3)
  assert.ok(meshes(a).every(m=>!m.visible))
  // The departed page's meshes were never hidden by the new batches.
  assert.ok(meshes(b).every(m=>m.visible))
})

test('leaving a completed multi-page cluster hides departed instances without unhiding survivors',()=>{
  const scene=new T.Scene(),sky=new SkylineBatches(scene)
  const a=page(),b=page(),c=page()
  sky.join(0,0,a)
  sky.join(1,0,b)
  const leaveC=sky.join(2,0,c)
  sky.flush()
  assert.equal(batches(scene).length,3)
  assert.ok([...meshes(a),...meshes(b),...meshes(c)].every(m=>!m.visible))
  leaveC()
  // Survivors remain hidden inside the live BatchedMeshes instead of re-uploading GPU buffers.
  assert.equal(batches(scene).length,3)
  assert.ok([...meshes(a),...meshes(b)].every(m=>!m.visible))
  assert.ok(meshes(c).every(m=>m.visible))
  sky.flush()
  assert.equal(batches(scene).length,3)
  assert.ok([...meshes(a),...meshes(b)].every(m=>!m.visible))
})
