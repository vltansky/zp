import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea,inside} from '../src/geography.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {shopDoor,visibleFronts} from '../src/storefronts.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const b=world.city.buildings.find(q=>q.id===93_000_024_949)!
const fronts=visibleFronts(b)!

test('the mapped workshop on Kruhova retains its west entrance and the Ivanova approach',()=>{
  const pin=world.city.items.find(i=>i.node===2452658036)!
  assert.ok(inside(...pin.p,b.p))
  assert.equal(pin.retail,'car_repair')
  assert.deepEqual(fronts.get(b.p[2])?.[0].source,pin)
  assert.equal(fronts.size,1)
  for(const [x,z] of [[5714,2108],[5709,2111]])assert.ok(!world.wall(x,z,1.25))
  for(let x=5722;x<=5736;x++)assert.ok(!world.wall(x,2122.5,.5))
  assert.ok(world.wall(5734,2120,.4))
  const [ramp,...rest]=world.city.areas.filter(a=>a.id===-b.id)
  assert.equal(rest.length,0)
  assert.equal(ramp.surface,'asphalt')
  for(let z=2122;z<=2127;z++){
    assert.ok(inArea(5734,z,ramp))
    assert.ok(!world.wall(5734,z,1.2))
  }
})

test('Kruhova keeps one workshop door and a low ridge at every distance',async()=>{
  const {sample}=await importSource(`
    import {shopfronts} from './src/storefronts.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(b,entries,height,lod){
      shopfronts.set(b,entries)
      const group=buildBuildings([b],height,lod)
      let top=-Infinity
      group.traverse(o=>{
        if(!o.geometry)return
        o.geometry.computeBoundingBox()
        top=Math.max(top,o.geometry.boundingBox.max.y)
        o.geometry.dispose()
      })
      return {top,doors:group.userData.doors??[]}
    }`)
  const roof=roofTop(world,b)
  assert.equal(roofDeck(b,roof),undefined)
  for(const lod of [0,1,2]){
    const {top,doors}=sample(b,fronts,world.height,lod)
    assert.ok(top>roof.eaves+.8&&top<roof.top)
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [d]=doors,shop=fronts.get(b.p[2])![0]
    assert.equal(d.kind,'shop')
    assert.equal(d.name,shop.name)
    assert.ok(d.nx<-.99&&Math.abs(d.z-b.p[2][1]-shopDoor(shop))<.01)
    for(let s=.4;s<6;s+=.25)assert.ok(!world.wall(d.x+d.nx*s,d.z+d.nz*s,.32))
    assert.ok(world.wall(d.x-d.nx,d.z-d.nz,.32))
  }
})
