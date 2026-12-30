import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {cityPass,markCullBox,partLimit} from '../src/sceneCull.ts'

function street(){
  const scene=new T.Scene(),page=new T.Group(),material=new T.MeshBasicMaterial()
  const part=(size:number,places:number[][])=>{
    const mesh=new T.InstancedMesh(new T.BoxGeometry(size,size,size),material,places.length)
    places.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)))
    page.add(mesh)
    return mesh
  }
  const bolt=part(.1,[[0,0,-60],[2,0,-60]]),near=part(.1,[[0,0,-3]]),kiosk=part(3,[[4,0,-60]])
  // A crown is many small leaves.
  const crown=part(.3,Array.from({length:900},(_,i)=>[i%30*.1,3+Math.floor(i/30)*.1,-60]))
  // Street furniture and landmarks wrap small props in a visibility-range LOD.
  const signMesh=new T.InstancedMesh(new T.BoxGeometry(.15,.15,.15),material,2)
  signMesh.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,0))
  signMesh.setMatrixAt(1,new T.Matrix4().makeTranslation(1,0,0))
  const signLod=new T.LOD()
  signLod.position.set(1,0,-60)
  signLod.addLevel(signMesh,0)
  signLod.addLevel(new T.Object3D(),120,.08)
  page.add(signLod)
  page.updateMatrixWorld(true)
  markCullBox(page)
  scene.add(page)
  const camera=new T.PerspectiveCamera(60,1,.1,500)
  camera.updateMatrixWorld()
  const shadows:boolean[][]=[],shadowNode=[bolt,signLod]
  const renderer={shadowMap:{render:()=>{shadows.push(shadowNode.map(n=>n.visible))}}} as unknown as T.WebGLRenderer
  const pass=cityPass(renderer,scene,camera)
  const look=()=>{
    let seen:boolean[]=[]
    pass(()=>{
      seen=[bolt,near,kiosk,crown,signLod].map(m=>m.visible)
      renderer.shadowMap.render([],scene,camera)
    })
    return seen
  }
  return {look,shadows,bolt,signLod,page}
}

test('a struggling device skips distant small parts including visibility-range LODs, never near, large or leafy ones',()=>{
  const {look,shadows,bolt,signLod,page}=street()
  try{
    assert.deepEqual(look(),[true,true,true,true,true])
    assert.equal(page.userData.smallParts,undefined,'a strong device does no extra work')
    partLimit.value=.02
    assert.deepEqual(look(),[false,true,true,true,false])
    // Shadows are drawn from the whole street, and nothing stays hidden.
    assert.deepEqual(shadows,[[true,true],[true,true]])
    assert.equal(bolt.visible,true)
    assert.equal(signLod.visible,true)
    partLimit.value=0
    assert.deepEqual(look(),[true,true,true,true,true])
  }finally{partLimit.value=0}
})
