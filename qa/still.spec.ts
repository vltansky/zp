import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {still} from '../src/still.ts'

test('a still subtree keeps its place without recomputing matrices',()=>{
  const scene=new T.Scene(),site=new T.Group(),lod=new T.LOD(),mesh=new T.Mesh()
  scene.matrixAutoUpdate=false
  site.position.set(10,0,0);lod.position.set(0,5,0);lod.rotation.y=Math.PI/2;mesh.position.set(1,0,0)
  scene.add(site.add(lod.add(mesh)))
  still(site)
  const place=()=>new T.Vector3().setFromMatrixPosition(mesh.matrixWorld).toArray().map(v=>+v.toFixed(6)+0)
  assert.deepEqual(place(),[10,5,-1])
  let work=0
  for(const o of [site,lod,mesh]){
    const multiply=o.matrixWorld.multiplyMatrices
    o.matrixWorld.multiplyMatrices=function(a,b){work++;return multiply.call(this,a,b)}
  }
  scene.updateMatrixWorld()
  assert.equal(work,0)
  assert.deepEqual(place(),[10,5,-1])
})
