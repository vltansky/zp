import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Mesh,MeshBasicMaterial,Raycaster,Vector3,DoubleSide,type BufferGeometry} from 'three'
import {busBody} from '../src/busBody.ts'
import {shuttleBody} from '../src/shuttleBody.ts'

for(const [label,body] of [['coach',busBody],['shuttle',shuttleBody]] as const){
  test(label+' near glazing has outward normals, with a real opening under each pane',()=>{
    const panes:BufferGeometry[]=[]
    const shell=new Mesh(body(true,panes),new MeshBasicMaterial({side:DoubleSide}))
    assert.ok(panes.length>=8)
    for(const g of panes){
      g.computeBoundingBox()
      const center=g.boundingBox!.getCenter(new Vector3())
      const side=Math.abs(center.z)>.9
      // The coach has a real central windshield divider. Probe beside it.
      if(!side&&label==='coach')center.z-=.32
      const outward=side?new Vector3(0,0,Math.sign(center.z)):new Vector3(Math.sign(center.x),0,0)
      const ray=new Raycaster(center.clone().addScaledVector(outward,.28),outward.negate(),0,.39)
      assert.ok(ray.intersectObject(new Mesh(g)).length,'backwards pane '+center.toArray())
      assert.equal(ray.intersectObject(shell).length,0,'blocked pane '+center.toArray())
    }
    const distant:BufferGeometry[]=[]
    body(false,distant)
    assert.equal(distant.length,0)
  })
}

test('inner wheel wells separate the passenger compartment from the road',()=>{
  for(const [body,axles] of [[busBody,[-1.35,2.17]],[shuttleBody,[-1.78,1.78]]] as const){
    const shell=new Mesh(body(true,[]),new MeshBasicMaterial({side:DoubleSide}))
    for(const x of axles)for(const sign of [-1,1]){
      const across=new Raycaster(new Vector3(x,.485,0),new Vector3(0,0,sign),0,.87)
      const down=new Raycaster(new Vector3(x,1.1,sign*.91),new Vector3(0,-1,0),0,.4)
      assert.ok(across.intersectObject(shell).length>0,'open wheel arch at '+x)
      assert.ok(down.intersectObject(shell).length>0,'exposed tire at '+x)
    }
  }
})

test('off-camera passengers and individual seat rows are culled without moving visible seats',async()=>{
  const {cabin}=await import('../src/cabin.ts')
  const {BufferGeometry,Frustum,Matrix4,PerspectiveCamera,InstancedMesh}=await import('three')
  const models={driver:new BufferGeometry(),left:new BufferGeometry(),right:new BufferGeometry(),forward:new BufferGeometry()}
  const positions:number[]=[]
  const draw=cabin((g,m)=>new InstancedMesh(g,m,13),(_,p)=>positions.push(p.elements[12]),models)
  const cam=new PerspectiveCamera(48,1,.05,500)
  const view=new Frustum()
  const capture=(target:number)=>{
    positions.length=0
    cam.position.set(0,1.52,4)
    cam.lookAt(0,1.52,target)
    cam.updateMatrixWorld()
    view.setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    draw(new Matrix4(),true,1234,4,view)
    return [...positions]
  }
  const near=capture(0)
  assert.ok(near.length>=6)
  assert.deepEqual(capture(10),[])
  assert.deepEqual(capture(0),near)
  cam.fov=17
  cam.updateProjectionMatrix()
  const close=capture(0)
  assert.ok(close.length>0&&close.length<near.length)
  assert.ok(close.every(x=>near.includes(x)))
})
