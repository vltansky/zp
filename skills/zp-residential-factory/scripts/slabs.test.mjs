import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {Mesh,PlaneGeometry} from 'three'
import {candidates,intersectSlab} from './slabs.mjs'

const site={x:-32,y:6,z:0,u:0,v:1,width:3,depth:1.125,call:0}

test('cell boundaries, repeated candidates and own building',()=>{
  const rec={id:1,slabs:[site]}
  const near={id:2,p:[[-34,-4],[-34,4],[-30,4]]}
  const far={id:3,p:[[0,0],[1,0],[1,1]]}
  const pairs=candidates([near,{...near,id:1},far],[rec])
  assert.deepEqual([...pairs],[[near,[{rec,site}]]])
  assert.throws(()=>candidates([near],[{...rec,slabs:[{...site,v:0}]}]),/Invalid slab/)
})

test('rotated wall, local translation, low roof and outside edge',()=>{
  const mesh=new Mesh(new PlaneGeometry(1,2))
  const check=(x,y,z)=>{
    mesh.position.set(x,y,z)
    mesh.updateMatrixWorld(true)
    return intersectSlab(mesh,site)
  }
  assert.ok(check(-32.5,6,0)>0)
  assert.equal(check(-32.5,3,0),0)
  assert.equal(check(-32.5,6,1.5),0)
  assert.equal(check(-31,6,0),0)
  mesh.geometry=mesh.geometry.toNonIndexed()
  assert.ok(check(-32.5,6,0)>0)
})
