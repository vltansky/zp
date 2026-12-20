import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh,MeshStandardMaterial} from 'three'
import {boulevardHands,clockHands,handGeometry,setAvenueTime} from '../src/clockHands.ts'

// Compile the clock's own vertex hook in isolation. Node does not run a
// WebGL driver, so the final projection is also checked in the Chrome sweep.
function hands(){
  const group=new Group()
  clockHands(group,[4.8,14,4.9,-.928])
  assert.equal(group.children.length,1)
  const mesh=group.children[0]
  assert.ok(mesh instanceof Mesh)
  assert.ok(mesh.material instanceof MeshStandardMaterial)
  assert.equal(mesh.position.y,14)
  assert.ok(Math.abs(mesh.position.x-4.8)<1e-5)
  assert.ok(Math.abs(mesh.position.z-4.9)<1e-5)
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>'} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0]
  mesh.material.onBeforeCompile(shader,{} as Parameters<MeshStandardMaterial['onBeforeCompile']>[1])
  assert.ok(shader.uniforms.dial)
  return shader.uniforms.dial.value
}

test('171 dial follows simulated local minutes and survives a paused tile reload',()=>{
  setAvenueTime(12)
  const at=hands()
  const close=(x:number,y:number,u:number,v:number)=>{
    for(const [i,target] of [x,y,u,v].entries())assert.ok(Math.abs(at.getComponent(i)-target)<1e-5)
  }
  close(0,1,0,1)
  setAvenueTime(3.25)
  close(Math.cos(Math.PI/24),-Math.sin(Math.PI/24),1,0)
  const frozen=at.clone()
  setAvenueTime(3.259)
  assert.deepEqual(at,frozen)
  assert.equal(hands(),at)
  setAvenueTime(18.5)
  close(-Math.sin(Math.PI/12),-Math.cos(Math.PI/12),0,-1)
  setAvenueTime(24)
  close(0,1,0,1)
})

test('boulevard dials share the facade time through a minute change and midnight',()=>{
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>'} as Parameters<MeshStandardMaterial['onBeforeCompile']>[0]
  boulevardHands.onBeforeCompile(shader,{} as Parameters<MeshStandardMaterial['onBeforeCompile']>[1])
  const axes=shader.uniforms.dial.value
  assert.equal(axes,hands())
  const geometry=handGeometry()
  const positions=geometry.getAttribute('position')
  assert.ok(positions.getZ(3)===0&&positions.getZ(8)>0)
  assert.ok(positions.getY(3)<positions.getY(8))
  assert.ok(geometry.boundingSphere!.radius>=positions.getY(8))
  setAvenueTime(23+59/60)
  assert.ok(axes.x<0&&axes.z<0)
  setAvenueTime(0)
  assert.deepEqual(axes.toArray(),[0,1,0,1])
})
