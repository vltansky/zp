import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {PageBatches} from '../src/pageBatches.ts'

const crown=new T.PlaneGeometry(),pole=new T.BoxGeometry(),leaf=new T.MeshLambertMaterial(),metal=new T.MeshStandardMaterial()
function furniture(x:number,n=2){
  const group=new T.Group()
  for(const [geo,m] of [[crown,leaf],[pole,metal]] as const){
    const mesh=new T.InstancedMesh(geo,m,n)
    for(let i=0;i<n;i++){
      mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x+i,0,0))
      mesh.setColorAt(i,new T.Color(x/1000,i/10,0))
    }
    group.add(mesh)
  }
  return group
}
const merged=(scene:T.Scene)=>scene.children as T.InstancedMesh[]
const parts=(g:T.Group)=>g.children as T.InstancedMesh[]

test('distant pages share one draw per geometry with every instance and colour intact',()=>{
  const scene=new T.Scene(),batches=new PageBatches(scene),a=furniture(0),b=furniture(128,3)
  batches.join(0,0,2,a);batches.join(1,0,2,b)
  batches.flush()
  assert.equal(merged(scene).length,2)
  assert.ok([...parts(a),...parts(b)].every(m=>!m.visible))
  for(const mesh of merged(scene)){
    assert.equal(mesh.count,5)
    const xs=[],matrix=new T.Matrix4(),color=new T.Color()
    for(let i=0;i<5;i++){
      mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,color)
      const x=matrix.elements[12]
      xs.push(x)
      assert.ok(Math.abs(color.r-(x<128?0:.128))<1e-6)
      assert.ok(mesh.boundingSphere!.containsPoint(new T.Vector3(x,0,0)))
    }
    assert.deepEqual(xs.sort((p,q)=>p-q),[0,1,128,129,130])
  }
})

test('a leaving page swap-removes its instances in place and disposes pools when empty',()=>{
  const scene=new T.Scene(),batches=new PageBatches(scene),a=furniture(0),b=furniture(128),c=furniture(256)
  const leaveA=batches.join(0,0,2,a)
  const leaveB=batches.join(1,0,2,b)
  const leaveC=batches.join(2,0,2,c)
  batches.flush()
  let freed=0
  for(const mesh of merged(scene))mesh.addEventListener('dispose',()=>freed++)
  leaveB()
  assert.equal(freed,0,'surviving pools stay allocated across a single page leave')
  assert.equal(merged(scene).length,2)
  assert.ok(parts(b).every(m=>m.visible),'departed page meshes are restored')
  assert.ok([...parts(a),...parts(c)].every(m=>!m.visible),'survivors remain batched')
  for(const mesh of merged(scene))assert.equal(mesh.count,4)
  batches.flush()
  assert.ok(parts(b).every(m=>m.visible),'a departed page is never hidden again')
  leaveA();leaveC()
  assert.equal(freed,2,'pools dispose once empty')
  assert.equal(merged(scene).length,0)
})

test('a zero budget merges one bin per call and unmerged bins keep drawing',()=>{
  const scene=new T.Scene(),batches=new PageBatches(scene),a=furniture(0),b=furniture(128)
  batches.join(0,0,2,a);batches.join(1,0,2,b)
  batches.flush(0)
  assert.equal(merged(scene).length,1)
  assert.equal([...parts(a),...parts(b)].filter(m=>m.visible).length,2)
  batches.flush(0)
  assert.equal(merged(scene).length,2)
})

test('shadowed, blended, heavy middle-ring and range-limited parts stay on their page',()=>{
  const scene=new T.Scene(),batches=new PageBatches(scene)
  const glass=new T.MeshStandardMaterial({transparent:true})
  const page=(lod:number,change:(g:T.Group)=>void)=>{const g=furniture(lod);change(g);return g}
  const cases:[number,(g:T.Group)=>void][]=[
    [2,g=>parts(g).forEach(m=>{m.castShadow=true})],
    [2,g=>parts(g).forEach(m=>{m.receiveShadow=true})],
    [2,g=>parts(g).forEach(m=>{m.material=glass})],
    [2,g=>{const lod=new T.LOD();lod.add(...g.children);g.add(lod)}]
  ]
  cases.forEach(([lod,change],n)=>{for(let i=0;i<2;i++)batches.join(n*4+i,0,lod,page(lod,change))})
  for(let i=0;i<2;i++)batches.join(40+i,0,1,furniture(0,400))
  batches.flush()
  // 400 planes are 800 triangles and 400 boxes 4800, both over the limit.
  assert.equal(merged(scene).length,0)
  for(let i=0;i<2;i++)batches.join(48+i,0,1,furniture(0,4))
  batches.flush()
  assert.equal(merged(scene).length,2)
})
