import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {growPool} from '../src/instanceTint.ts'
import {dropVertices} from '../src/uploadOnce.ts'

test('a full traffic pool doubles and keeps every staged car',()=>{
  const g=new T.PlaneGeometry(),mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial(),2)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  g.setAttribute('carWear',new T.InstancedBufferAttribute(new Float32Array([.25,.75]),1))
  for(const i of [0,1]){
    mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i+1,0,0))
    mesh.setColorAt(i,new T.Color(i,.5,1))
  }
  const corners=g.attributes.position
  let freed=0
  mesh.addEventListener('dispose',()=>freed++)
  growPool(mesh)
  assert.equal(freed,1,'the old GPU buffers are released')
  assert.equal(mesh.instanceMatrix.count,4)
  assert.equal(mesh.instanceMatrix.usage,T.DynamicDrawUsage)
  assert.equal(mesh.instanceColor!.count,4)
  assert.deepEqual([...g.getAttribute('carWear').array],[.25,.75,0,0])
  assert.equal(g.attributes.position,corners,'shared vertices stay')
  const m=new T.Matrix4(),c=new T.Color()
  for(const i of [0,1]){
    mesh.getMatrixAt(i,m);mesh.getColorAt(i,c)
    assert.equal(m.elements[12],i+1)
    assert.deepEqual(c.toArray(),[i,.5,1])
  }
})

test('a phone keeps the size of uploaded buildings but not their vertices',()=>{
  const phone=new T.BoxGeometry(),desk=new T.BoxGeometry()
  dropVertices(phone,true);dropVertices(desk,false)
  // Three calls this right after it copies an attribute to the GPU.
  for(const g of [phone,desk])for(const a of [...Object.values(g.attributes),g.index!])(a as T.BufferAttribute).onUploadCallback()
  assert.equal(phone.attributes.position.array.length,0)
  assert.ok(phone.index!.array instanceof Uint16Array,'the index type still selects the draw call')
  assert.equal(phone.index!.count,36)
  assert.equal(phone.attributes.position.count,24)
  assert.equal(desk.attributes.position.array.length,72)
})
