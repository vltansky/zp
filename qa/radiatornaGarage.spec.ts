import assert from 'node:assert/strict'
import {test} from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {garageBays} from '../src/garageFronts.ts'
import {clockwise} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyCity} from './surveyCity.ts'

test('the tall Radiatorna garage opens onto the apron north of the separate shop',()=>{
  const {world}=packedWorld
  const garage=world.city.buildings.find(b=>b.id===311086785)!
  const shop=world.city.buildings.find(b=>b.id===311086772)!
  assert.equal(garage.type,'garages')
  assert.equal(buildingStyle(garage).levels,1)
  assert.equal(buildingStyle(garage).rise,4.5)
  assert.equal(buildingStyle(shop).levels,1)
  assert.notEqual(shop.type,'garages')
  assert.deepEqual(garage.p,surveyCity.buildings.find(b=>b.id===garage.id)!.p)
  assert.ok(world.wall(3329,-4509,.4))
  const ring=clockwise(garage.p)
  const blocked=(x:number,z:number,r:number)=>world.wall(x,z,r)
  assert.deepEqual([...garageBays(garage,ring,blocked)],[0])
  const [[x,z],[a,b]]=ring,w=Math.hypot(a-x,b-z),u=(a-x)/w,v=(b-z)/w
  assert.ok(u>.9)
  for(let i=0;i<6;i++){
    const along=w*(i+.5)/6
    for(let d=1.5;d<=6;d+=.5)assert.ok(!blocked(x+along*u-d*v,z+along*v+d*u,1.05))
  }
})
