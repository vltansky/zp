import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {visibilityRange} from '../src/furnitureCull.ts'

function row(material=new T.MeshStandardMaterial()){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,96)
  const stamps=Array.from({length:mesh.count},(_,i):[T.Matrix4,T.Color]=>{
    const matrix=new T.Matrix4().makeTranslation((Math.floor(i/32)-1)*24,0,-8)
    mesh.setMatrixAt(i,matrix)
    return [matrix,new T.Color()]
  })
  const group=visibilityRange(mesh,stamps)
  group.position.x+=10
  group.updateMatrixWorld()
  return mesh
}

function draw(mesh:T.InstancedMesh,x:number){
  const camera=new T.PerspectiveCamera(55,1,.1,60)
  camera.position.x=x
  camera.updateMatrixWorld()
  const args=[null!,null!,camera,mesh.geometry,mesh.material as T.Material,null!] as const
  const full=mesh.count
  mesh.onBeforeRender(...args)
  const count=mesh.count
  mesh.onAfterRender(...args)
  assert.equal(mesh.count,full,'restore all casters before shadow pass')
  return count
}

test('static prop batches trim only the hidden suffix for each camera',()=>{
  const mesh=row()
  assert.equal(draw(mesh,10),64)
  assert.equal(draw(mesh,34),96)
  assert.equal(draw(mesh,-14),32)
  assert.equal(draw(mesh,60),0)
})

test('custom vertex motion and displacement stay outside static clipping',()=>{
  const material=new T.MeshStandardMaterial()
  material.onBeforeCompile=()=>{}
  assert.equal(draw(row(material),10),96)
  assert.equal(draw(row(new T.MeshStandardMaterial({displacementMap:new T.Texture()})),10),96)
})

test('keep long props crossing the frame even if the final instance centre is outside',()=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),64)
  const stamps=Array.from({length:mesh.count},(_,i):[T.Matrix4,T.Color]=>{
    const matrix=new T.Matrix4().makeScale(i===63?52:1,1,1).setPosition(24,0,-8)
    mesh.setMatrixAt(i,matrix)
    return [matrix,new T.Color()]
  })
  visibilityRange(mesh,stamps).updateMatrixWorld()
  assert.equal(draw(mesh,0),64)
})
