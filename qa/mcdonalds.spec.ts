import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {walls} from '../src/storefronts.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const building=city.buildings.find(b=>b.id===428980449)!
const faces=walls(building)

test('Sobornyi 218-A has the street façades used by the dining room and entrance',()=>{
  assert.equal(faces.length,8)
  assert.equal(building.levels,2)
  assert.ok(faces[0].length>37&&faces[0].length<38)
  assert.ok(faces[7].length>13&&faces[7].length<14)
  assert.deepEqual(faces[7].a,[-410.64,-934.4])
  assert.deepEqual(faces[7].end,faces[0].a)
  const base=building.p.reduce((sum,p)=>sum+world.height(...p),0)/building.p.length-.33
  assert.ok(Math.abs(world.ground(-405.45,-929.975)-base)<.12)
})

test('a walker reaches the double doors from Sobornyi and stops at the glass',()=>{
  const {a,end,length}=faces[7]
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  for(const offset of [-.55,.55]){
    const x=a[0]+(length/2+offset)*u,z=a[1]+(length/2+offset)*v
    for(const d of [7,3,1,.5])assert.ok(!world.wall(x-v*d,z+u*d,.3))
    assert.ok(world.wall(x-v*.2,z+u*.2,.3))
  }
})
