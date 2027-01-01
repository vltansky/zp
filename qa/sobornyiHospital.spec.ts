import assert from 'node:assert/strict'
import test from 'node:test'
import {prospectBays} from '../src/prospectBays.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

test('hospital wards stay clear of generated shops and both ends of the Sobornyi fence are open',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const wards=world.city.buildings.filter(b=>b.id===353766693||b.type==='hospital'||b.amenity==='hospital')
    const hall=wards.find(b=>b.id===353766693)!
    assert.equal(buildingStyle(hall).levels,4)
    assert.deepEqual(wards.filter(b=>prospectBays.has(b)).map(b=>b.id),[])
    const rails=world.city.details!.filter(d=>d.id.startsWith('hospital/sobornyi-70'))
    assert.equal(rails.length,1)
    const [[x,z],[u,v]]=rails[0].p
    const length=Math.hypot(u-x,v-z)
    assert.ok(length>69&&length<72)
    const wall=(s:number,d:number)=>world.wall(x+((u-x)*s-(v-z)*d)/length,z+((v-z)*s+(u-x)*d)/length,.32)
    for(let s=0;s<length;s+=.5){
      assert.ok(wall(s,0))
      assert.ok(!wall(s,4.5),'sidewalk at '+s)
    }
    for(const s of [-3,length+3])for(let d=-4;d<5;d+=.5)assert.ok(!wall(s,d),'gate at '+s+' '+d)
  }
})
