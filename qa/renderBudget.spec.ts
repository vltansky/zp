import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {FrameBudget} from '../src/frameBudget.ts'
import {SkylineBatches} from '../src/skylineBatches.ts'
import {sunCascade} from '../src/sunCascade.ts'

test('slow frames lower resolution first, recovery needs sustained headroom',()=>{
  const budget=new FrameBudget()
  const frames=(count:number,dt:number)=>{for(let i=0;i<count;i++)budget.sample(dt)}
  frames(20,.04)
  budget.sample(2)
  frames(34,.04)
  assert.equal(budget.scale,1)
  frames(20,.04)
  assert.equal(budget.scale,.87)
  frames(51,.04)
  assert.equal(budget.scale,.75)
  assert.equal(budget.reduced,false)
  frames(51,.04)
  assert.equal(budget.reduced,true)
  frames(480,1/60)
  assert.equal(budget.reduced,true)
  frames(70,1/60)
  assert.equal(budget.reduced,false)
  budget.reset()
  assert.equal(budget.scale,1)
})

test('distant batch retains per-object culling and restores survivors on promotion',()=>{
  const scene=new T.Scene(),batches=new SkylineBatches(scene)
  const material=new T.MeshStandardMaterial()
  function tile(i:number){
    const group=new T.Group()
    const mesh=new T.Mesh(new T.PlaneGeometry().translate(i*128,0,0),material)
    mesh.receiveShadow=true
    group.add(mesh)
    return {mesh,leave:batches.join(i,0,group)}
  }
  const a=tile(0),b=tile(1),c=tile(4)
  batches.flush()
  const batch=scene.children[0] as T.BatchedMesh
  assert.ok(batch.perObjectFrustumCulled)
  assert.equal(batch.instanceCount,2)
  assert.equal(a.mesh.visible,false)
  assert.equal(c.mesh.visible,true)
  b.leave()
  assert.equal(a.mesh.visible,true)
  assert.equal(scene.children.length,0)
  a.leave();c.leave()
  batches.flush()
  assert.equal(scene.children.length,0)
})

test('distant shadow waits for settled tiles and switches off with the preset',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  scene.add(sun)
  const cascade=sunCascade(scene),eye=new T.Vector3(),dir=new T.Vector3(0,1,0)
  const far=scene.children[1] as T.DirectionalLight
  cascade.set(sun,true)
  assert.ok(far.visible)
  cascade.frame(eye,dir,1,true)
  far.shadow.needsUpdate=false
  cascade.frame(eye,dir,2,false)
  assert.equal(far.shadow.needsUpdate,false)
  cascade.frame(eye,dir,2,true)
  assert.equal(far.shadow.needsUpdate,true)
  cascade.set(sun,false)
  assert.equal(far.visible,false)
})
