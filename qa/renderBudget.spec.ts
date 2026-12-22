import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {FrameBudget} from '../src/frameBudget.ts'
import {SkylineBatches} from '../src/skylineBatches.ts'
import {sunCascade} from '../src/sunCascade.ts'

function feed(b:FrameBudget,n:number,dt:number,active=true){
  let changes=0
  for(let i=0;i<n;i++)if(b.sample(dt,active))changes++
  return changes
}

test('sustained driving load reduces shadows before deeper resolution cuts',()=>{
  for(const dt of [.05,.10,.30]){
    const b=new FrameBudget()
    let n=0
    while(!b.reduced&&n<24){b.sample(dt);n++}
    assert.ok(n*dt<=1.5&&b.reduced)
    assert.equal(b.scale,1)
    feed(b,Math.ceil(6/dt),dt)
    assert.ok(b.scale>=.55&&b.scale<.75)
    assert.equal(feed(b,100,dt),0)
    b.reset()
    assert.equal(b.scale,1)
    assert.ok(!b.reduced)
  }
})

test('mixed vsync misses get one cut, stable 40 fps holds and isolated stalls never lower quality',()=>{
  assert.equal(feed(new FrameBudget(),600,.025),0)
  const b=new FrameBudget()
  for(let i=0;i<8;i++){feed(b,40,1/60);b.sample(.3)}
  assert.equal(b.scale,1)
  for(let i=0;i<300;i++){b.sample(1/60);b.sample(1/30)}
  assert.ok(b.reduced&&b.scale===1)
  assert.equal(feed(b,600,.025),0)
  assert.equal(feed(b,300,1/30),0)
  assert.equal(b.scale,1)
})

test('25 fps keeps fine detail and 45 fps restores full effects within eight seconds',()=>{
  const b=new FrameBudget()
  feed(b,250,1/25)
  assert.equal(b.scale,.82)
  feed(b,45*8,1/45)
  assert.equal(b.scale,1)
  assert.equal(b.reduced,false)
})

test('stable 30 fps reduces effects only and a severe slowdown can still recover',()=>{
  const b=new FrameBudget()
  feed(b,300,1/30)
  assert.ok(b.reduced&&b.scale===1)
  feed(b,100,1/15)
  assert.equal(b.scale,.60)
  feed(b,30*10,1/30)
  assert.ok(b.reduced&&b.scale===1)
  feed(b,60*12,1/60)
  assert.equal(b.scale,1)
  assert.equal(b.reduced,false)
})

test('menu, hidden and paused intervals discard partial pressure and the first resumed delta',()=>{
  const b=new FrameBudget()
  for(let i=0;i<20;i++){
    feed(b,3,.10)
    feed(b,15,.3,false)
    b.sample(3)
  }
  assert.equal(b.scale,1)
  feed(b,60,.05)
  const floor=b.scale
  feed(b,900,1/60,false)
  assert.equal(b.scale,floor)
  assert.equal(feed(b,90,1/60),0)
  assert.equal(feed(b,60,1/60),1)
  assert.ok(b.scale>floor&&b.scale<1)
  feed(b,2200,1/60)
  assert.equal(b.scale,1)
})

test('failed recovery backs off before retrying an expensive tier',()=>{
  const b=new FrameBudget()
  feed(b,100,.05)
  feed(b,150,1/60)
  assert.equal(feed(b,15,.05),1)
  assert.equal(feed(b,900,1/60),0)
  assert.equal(feed(b,380,1/60),1)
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

test('a reduced start recovers resolution with stable fast frames',()=>{
  const budget=new FrameBudget()
  budget.startReduced()
  assert.ok(budget.reduced&&budget.scale<1)
  feed(budget,1000,1/60)
  assert.equal(budget.scale,1)
  assert.equal(budget.reduced,false)
})
