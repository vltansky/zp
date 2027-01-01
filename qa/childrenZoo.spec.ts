import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {deer,emus,zooShelter} from '../src/places/scenery/childrenZooPlan.ts'
import {importSource} from './mount.mjs'

test('the railway zoo replaces only the two estimated houses and leaves the walk clear',async()=>{
  const {world}=packedWorld
  const {roofDeck,roofTop}=await importSource("export {roofDeck,roofTop} from './src/roofTops.ts'",{name:'qa-zoo-roofs'})
  for(const [id,x,z] of [[deer,5166,6596],[emus,5185,6606]]){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(b.type,'stable')
    const named={...b,type:'house',levels:undefined,height:undefined,roof:undefined,name:'survey'}
    assert.equal(zooShelter(named),named)
    assert.equal(world.wall(x,z,.32),true)
    const roof=roofTop(world,b)
    assert.equal(roofDeck(b,roof),undefined)
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],world.height,lod)
      let top=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)top=Math.max(top,p.getY(i))
        o.geometry.dispose()
      })
      assert.ok(top>world.height(x,z)+2.7&&top<=roof.top)
      assert.equal(mesh.userData.doors?.length??0,0)
    }
  }
  for(let i=0;i<=40;i+=.25)assert.ok(!world.wall(5191-i*.78,6592+i*.5,.32))
})
