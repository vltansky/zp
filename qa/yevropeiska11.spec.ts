import assert from 'node:assert/strict'
import test from 'node:test'
import {chainFor} from '../src/chains.ts'
import {shopDoor,shopfronts} from '../src/storefronts.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings,world} from './passageGeometry.mjs'

const id=195056708
// Yevropeiska 11, 16 August 2016. Projected centre of the green panel
// above the steps, measured south along the street wall from vertex 1.
const axis=84.7

test('Економ retains a single accessible entrance in the south bay of Yevropeiska 11',()=>{
  for(const {world:w} of [packedWorld,surveyWorld]){
    const b=w.city.buildings.find(b=>b.id===id)!
    const shops=shopfronts.get(b)!
    assert.equal(shops.size,1)
    const row=shops.get(b.p[1])!
    assert.equal(row.length,1)
    const [shop]=row
    assert.ok('node' in shop.source&&shop.source.node===3048499412)
    assert.equal(chainFor(shop.source)?.id,'econom')
    assert.ok(Math.abs(shop.center-axis)<1&&Math.abs(shopDoor(shop)-axis)<1)
    const [[a,c],[x,z]]=b.p,length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
    const door=shopDoor(shop)
    for(let d=.6;d<=12;d+=.2)assert.ok(!w.wall(x+u*door-v*d,z+v*door+u*d,.32))
  }
})

test('the green sign stays over the entrance at every distance without a second residential door',()=>{
  const b=world.city.buildings.find(b=>b.id===id)!
  const [[a,c],[x,z]]=b.p,length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
  const along=(px:number,pz:number)=>(px-x)*u+(pz-z)*v
  for(const lod of [0,1,2]){
    const group=buildBuildings([b],world.height,lod,world.doors)
    const signs=[]
    for(const mesh of group.children){
      if(!mesh.isMesh)continue
      const p=mesh.geometry.attributes.position
      if(mesh.material.name==='sign')for(let i=0;i<p.count;i+=4)
        signs.push((along(p.getX(i),p.getZ(i))+along(p.getX(i+2),p.getZ(i+2)))/2)
      mesh.geometry.dispose()
    }
    assert.equal(signs.length,1)
    assert.ok(Math.abs(signs[0]-axis)<1)
    if(lod)continue
    const doors=group.userData.doors.filter(d=>d.nx<-.98&&Math.abs(along(d.x,d.z)-axis)<3)
    assert.equal(doors.length,1)
    assert.equal(doors[0].kind,'shop')
    assert.ok(Math.abs(along(doors[0].x,doors[0].z)-axis)<1)
  }
})
