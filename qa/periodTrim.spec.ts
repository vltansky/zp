import * as T from 'three'
import {prepareFinish,setFinish} from '../src/busFinish.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {periodVehicle} from '../src/periodFleet.ts'
import {periodTrim} from '../src/periodTrim.ts'
import {routes} from '../src/busRoutes.ts'

test('fleet trim stays clear of the sloping bonnet and never spans a doorway with paint',()=>{
  const errors=new Set<string>()
  for(const route of routes)for(const alt of [false,true]){
    const v=periodVehicle(route.ref,alt)
    if(!v)continue
    periodTrim(v,(x,y,z,w,h,d,colour)=>{
      if(colour===v.band)errors.add(route.ref+' raised paint')
      if(v.body==='Bogdan')return
      if(x+w/2>1.2&&y>2.1)errors.add(route.ref+' roof over glass')
      if(x+w/2>2.78&&Math.abs(z)+d/2>.56)errors.add(route.ref+' floating nose')
    },true)
  }
  assert.deepEqual([...errors],[])
})

test('paint stays with each vehicle when near and distant batches have different orders',()=>{
  const batch=()=>new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2)
  const near=batch(),far=batch()
  near.count=far.count=0
  prepareFinish(near)
  const paint=near.geometry.getAttribute('busBand')
  far.geometry.setAttribute('busBand',paint)
  prepareFinish(far)
  setFinish(near,periodVehicle('46',true))
  setFinish(far,periodVehicle('69'))
  near.count++
  setFinish(near,periodVehicle('46'))
  assert.equal(paint.getW(0),1)
  assert.equal(paint.getW(1),0)
  assert.equal(far.geometry.getAttribute('busBand').getW(0),3)
})
