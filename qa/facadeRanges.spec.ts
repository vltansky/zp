import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {facadeBounds,clipFacade} from '../src/facadeRanges.ts'

function facade(){
  const points:number[]=[],indices:number[]=[]
  for(const x of [-24,0,24])for(let i=0;i<331;i++){
    const a=points.length/3
    points.push(x-1,0,-8,x+1,0,-8,x,.8,-8)
    indices.push(a,a+1,a+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  return new T.Mesh(g)
}

function draw(mesh:T.Mesh,camera:T.Camera){
  mesh.updateMatrixWorld()
  camera.updateMatrixWorld()
  const args=[null!,null!,camera,mesh.geometry,mesh.material as T.Material,null!] as const
  mesh.onBeforeRender(...args)
  const range={...mesh.geometry.drawRange}
  mesh.onAfterRender(...args)
  assert.deepEqual(mesh.geometry.drawRange,{start:0,count:Infinity})
  return range
}

test('each camera sees its own section and the next shadow pass still has the original geometry',()=>{
  const mesh=facade(),g=mesh.geometry
  const bounds=facadeBounds(g)
  assert.ok(bounds)
  clipFacade(mesh,bounds)
  const camera=new T.PerspectiveCamera(55,1,.1,60)
  const mid=draw(mesh,camera)
  assert.ok(mid.start>0&&mid.start<=331*3&&mid.count<g.index!.count)
  assert.ok(mid.start+mid.count>=662*3)
  camera.position.x=24
  const end=draw(mesh,camera)
  assert.equal(end.start+end.count,g.index!.count)
  camera.position.x=60
  assert.equal(draw(mesh,camera).count,0)
  mesh.position.x=84
  assert.equal(draw(mesh,camera).start,0)
})

test('preserve crossing triangles, even when all their vertices are outside',()=>{
  const mesh=facade(),g=mesh.geometry
  const p=g.getAttribute('position')
  for(let j=0;j<p.count;j+=3){
    p.setXYZ(j,-40,-40,-1)
    p.setXYZ(j+1,40,-40,-1)
    p.setXYZ(j+2,0,40,-1)
  }
  clipFacade(mesh,facadeBounds(g)!)
  const range=draw(mesh,new T.PerspectiveCamera())
  assert.equal(range.start,0)
  assert.equal(range.count,g.index!.count)
})

test('do not replace partial, grouped or unindexed draws',()=>{
  const g=facade().geometry
  g.setDrawRange(30,93)
  assert.equal(facadeBounds(g),undefined)
  g.setDrawRange(0,Infinity)
  g.addGroup(0,3)
  assert.equal(facadeBounds(g),undefined)
  g.clearGroups()
  g.setIndex(null)
  assert.equal(facadeBounds(g),undefined)
})

test('respect index order, mesh transforms and a reflection looking back toward the block',()=>{
  const mesh=facade(),g=mesh.geometry
  const ix=g.index!.array
  // The first and last sections refer to each other's vertices.
  for(let i=0;i<331*3;i++){
    const t=ix[i]
    ix[i]=ix[i+662*3]
    ix[i+662*3]=t
  }
  clipFacade(mesh,facadeBounds(g)!)
  mesh.rotation.y=Math.PI/2
  mesh.position.set(10,0,0)
  const camera=new T.PerspectiveCamera(60,1,.1,16)
  camera.position.set(2,0,-32)
  camera.rotation.y=Math.PI
  const first=draw(mesh,camera)
  assert.equal(first.start,0)
  assert.ok(first.count>=331*3&&first.count<ix.length)
  camera.position.set(2,0,32)
  camera.rotation.y=0
  const last=draw(mesh,camera)
  assert.ok(last.start>0&&last.start<=662*3)
  assert.equal(last.start+last.count,ix.length)
})

test('clip both hidden ends of a short facade in a single draw',()=>{
  const mesh=facade(),g=mesh.geometry
  const indices=g.index!.array
  g.setIndex([0,331,662].flatMap(start=>Array.from(indices.slice(start*3,(start+24)*3))))
  const bounds=facadeBounds(g)
  assert.ok(bounds)
  clipFacade(mesh,bounds)
  assert.deepEqual(draw(mesh,new T.PerspectiveCamera()),{start:72,count:72})
})

test('preserve the final partial run on either side of the span change',()=>{
  for(const count of [1536,1537]){
    const mesh=facade(),g=mesh.geometry
    g.setIndex([...Array(count-1).fill([0,1,2]).flat(),993,994,995])
    const bounds=facadeBounds(g)
    assert.ok(bounds)
    clipFacade(mesh,bounds)
    const range=draw(mesh,new T.PerspectiveCamera())
    assert.ok(range.start>0&&range.count>0)
    assert.equal(range.start+range.count,count*3)
  }
})
