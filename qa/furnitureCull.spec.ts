import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {subCells,visibilityRange} from '../src/furnitureCull.ts'

type Stamp=[T.Matrix4,T.Color]

function referenceCount(mesh:T.InstancedMesh,camera:T.Camera,full:number){
  const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld)
  const volume=new T.Frustum().setFromProjectionMatrix(clip)
  const instance=new T.Matrix4(),sphere=new T.Sphere()
  let end=full
  while(end){
    mesh.getMatrixAt(end-1,instance)
    const e=instance.elements
    sphere.copy(mesh.geometry.boundingSphere!)
    sphere.center.applyMatrix4(instance)
    sphere.radius=sphere.radius*Math.sqrt(
      e[0]**2+e[1]**2+e[2]**2+e[4]**2+e[5]**2+e[6]**2+e[8]**2+e[9]**2+e[10]**2
    )+.08
    if(volume.intersectsSphere(sphere))break
    end--
  }
  return end
}

function renderOnce(mesh:T.InstancedMesh,camera:T.Camera){
  const full=mesh.count
  const args=[null!,null!,camera,mesh.geometry,mesh.material as T.Material,null!] as const
  mesh.onBeforeRender(...args)
  const drawn=mesh.count
  mesh.onAfterRender(...args)
  assert.equal(mesh.count,full)
  return drawn
}

test('subCells keeps bins below 14000 triangles together and splits larger ones by 64 m cell',()=>{
  const geo=new T.BoxGeometry() // 12 triangles
  const makeStamps=(n:number):Stamp[]=>Array.from({length:n},(_,i)=>[
    new T.Matrix4().makeTranslation((i%2)*80,0,Math.floor(i/2)%2*80),
    new T.Color(),
  ])
  // 1000 * 12 = 12000 < 14000 -> single cell
  assert.equal(subCells(geo,makeStamps(1000)).length,1)
  // 1200 * 12 = 14400 >= 14000 -> split across 4 sub-cells
  assert.equal(subCells(geo,makeStamps(1200)).length,4)
})

test('fast sphere culling matches reference for identity, translated, rotated, and sheared instances',()=>{
  const geo=new T.BoxGeometry(1,1,1)
  geo.translate(1.5,-.5,.75)
  const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial(),96)
  const stamps:Stamp[]=Array.from({length:mesh.count},(_,i)=>{
    const m=new T.Matrix4().makeTranslation((i-48)*1.8,(i%5)-2,-18-(i%7)*2)
    // Add shear and non-uniform scale to exercise Frobenius norm.
    m.elements[1]=.25
    m.elements[4]=-.15
    m.elements[0]=1.4
    mesh.setMatrixAt(i,m)
    return [m,new T.Color()]
  })
  const group=visibilityRange(mesh,stamps)
  group.updateMatrixWorld(true)

  const camera=new T.PerspectiveCamera(50,1.2,.5,120)
  for(const [x,y,z,rotY,fov] of [
    [0,0,20,0,50],
    [-35,4,15,.3,50],
    [40,-2,10,-.4,65],
    [0,0,-200,0,50],
  ]){
    camera.fov=fov
    camera.updateProjectionMatrix()
    camera.position.set(x,y,z)
    camera.rotation.set(0,rotY,0)
    camera.updateMatrixWorld(true)
    assert.equal(renderOnce(mesh,camera),referenceCount(mesh,camera,96))
  }

  // Non-identity world transform (moved parent LOD)
  group.position.set(14,-3,6)
  group.rotation.y=.35
  group.updateMatrixWorld(true)
  assert.equal(renderOnce(mesh,camera),referenceCount(mesh,camera,96))
})

test('early-out keeps full count when mesh.boundingSphere is completely inside frustum',()=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),80)
  const stamps:Stamp[]=Array.from({length:mesh.count},(_,i)=>{
    const m=new T.Matrix4().makeTranslation((i%8)-3.5,Math.floor(i/8)-4.5,-30)
    mesh.setMatrixAt(i,m)
    return [m,new T.Color()]
  })
  const root=visibilityRange(mesh,stamps)
  root.updateMatrixWorld(true)

  const camera=new T.PerspectiveCamera(60,1,.1,200)
  camera.position.set(0,0,10)
  camera.updateMatrixWorld(true)
  assert.equal(renderOnce(mesh,camera),80)
})

test('camera viewProj cache handles shared camera passes and invalidates on camera switch or mutation',()=>{
  const makeMesh=(zOffset:number)=>{
    const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),96)
    const stamps:Stamp[]=Array.from({length:mesh.count},(_,i)=>{
      const m=new T.Matrix4().makeTranslation((Math.floor(i/32)-1)*24,0,zOffset)
      mesh.setMatrixAt(i,m)
      return [m,new T.Color()]
    })
    const root=visibilityRange(mesh,stamps)
    root.updateMatrixWorld(true)
    return mesh
  }
  const a=makeMesh(-8),b=makeMesh(-12)
  const cam1=new T.PerspectiveCamera(55,1,.1,60)
  cam1.position.set(0,0,0)
  cam1.updateMatrixWorld(true)

  const cam2=new T.PerspectiveCamera(55,1,.1,60)
  cam2.position.set(30,0,0)
  cam2.updateMatrixWorld(true)

  // Two meshes sharing cam1 in the same pass
  assert.equal(renderOnce(a,cam1),referenceCount(a,cam1,96))
  assert.equal(renderOnce(b,cam1),referenceCount(b,cam1,96))

  // Switch to cam2 (e.g. reflection camera)
  assert.equal(renderOnce(a,cam2),referenceCount(a,cam2,96))

  // Mutate cam1 in place (next frame)
  cam1.position.x=-24
  cam1.updateMatrixWorld(true)
  assert.equal(renderOnce(a,cam1),referenceCount(a,cam1,96))

  // Change projection matrix only
  cam1.fov=20
  cam1.updateProjectionMatrix()
  assert.equal(renderOnce(a,cam1),referenceCount(a,cam1,96))
})
