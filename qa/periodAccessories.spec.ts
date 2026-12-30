import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ownerParts} from '../src/periodAccessories.ts'

const models=['VAZ-2107','ВАЗ-2109','ЗАЗ-1102 Таврія','Daewoo Nexia','ЗАЗ-968М Запорожець','ЗАЗ-965 Запорожець']
test('owner accessories fit inside the car envelope and stay out of the wheel pivots',()=>{
  for(const model of models){
    const parts=ownerParts(model)
    assert.ok(parts.length>0)
    for(const {mesh,chance} of parts){
      assert.ok(mesh.userData.ownerAccessory)
      assert.ok(chance>0&&chance<1)
      const box=new T.Box3().setFromObject(mesh)
      assert.ok(box.min.y>0&&box.max.y<1.42)
      assert.ok(box.min.x>-.82&&box.max.x<.82)
      assert.ok(box.min.z>-2&&box.max.z<2)
      if(mesh.name==='Window deflectors'){
        const a=mesh.geometry.attributes.position
        for(let i=0;i<a.count;i++)assert.ok(Math.abs(a.getX(i))>.5&&a.getY(i)>.88)
      }
    }
  }
})
test('only the flexible ZAZ earth straps reach down behind the rear axle',()=>{
  for(const name of models){
    const straps=ownerParts(name).filter(({mesh})=>mesh.geometry.name==='Earth strap')
    assert.equal(straps.length,name.startsWith('ЗАЗ-96')?1:0,name)
    for(const {mesh} of straps){
      const box=new T.Box3().setFromObject(mesh)
      assert.ok(box.min.y>0&&box.min.y<.02&&box.max.y>.3)
      assert.ok(box.min.z>1.3&&box.max.x-box.min.x<.04)
    }
  }
})

test('the garage mixes plain and accessorised cars and reserves the bonnet shield for the Samara',()=>{
  const selected=models.map(name=>ownerParts(name).filter(p=>p.player).map(p=>p.mesh.name))
  assert.deepEqual(selected[5],[])
  assert.deepEqual(selected[2],['Window deflectors'])
  assert.deepEqual(selected.map(names=>names.includes('Bonnet shield')),[false,true,false,false,false,false])
  assert.deepEqual(ownerParts('Skoda Octavia'),[])
})

test('nearby traffic keeps the same equipment for a given owner and omits it at distance',async()=>{
  const {importSource}=await import('./mount.mjs')
  const {trafficModel}=await importSource(`export {trafficModel} from './src/streetFleet.ts'`)
  const car=new T.Group()
  car.name='ВАЗ-2109'
  const body=new T.Mesh(new T.BoxGeometry(1.6,1.2,4),new T.MeshStandardMaterial())
  body.castShadow=true
  car.add(body)
  // On deferred startup the garage already has the player's accessories.
  for(const {mesh} of ownerParts(car.name))car.add(mesh)
  const staged:T.InstancedMesh[]=[]
  const draw=trafficModel(car,(g:T.BufferGeometry,m:T.Material,n:number)=>new T.InstancedMesh(g,m,n),
    (batch:T.InstancedMesh)=>staged.push(batch),new T.BoxGeometry())
  const count=(owner:number,tier=0)=>{
    staged.length=0
    draw(new T.Matrix4(),new T.Color(),0,tier,0,0,0,0,false,owner)
    return staged.length
  }
  const plain=count(.99)
  assert.equal(count(.001),plain+3)
  assert.equal(count(.99),plain)
  assert.equal(count(.001,2),count(.99,2))
})
