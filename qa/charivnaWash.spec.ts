import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea} from '../src/geography.ts'
import {roofTop} from '../src/roofTops.ts'
import {importSource} from './mount.mjs'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const wash=world.city.buildings.find(b=>b.id===476436607)!

test('the four wash bays at No. 62 have paved approaches from the service lane',()=>{
  const [court,...duplicates]=world.city.areas.filter(a=>a.id===-wash.id)
  assert.equal(duplicates.length,0)
  assert.equal(court.surface,'asphalt')
  const lane=world.city.roads.find(r=>r.id===476436606)!
  assert.ok(inArea(...lane.p.at(-1)!,court))
  const [[a,c],[x,z]]=wash.p,l=Math.hypot(a-x,c-z),u=(a-x)/l,v=(c-z)/l
  for(const bay of [4.3,10,23.7,29.4]){
    assert.ok(world.wall(x+u*bay,z+v*bay,.32))
    for(let d=1.6;d<9;d+=.25){
      const px=x+u*bay-v*d,pz=z+v*bay+u*d
      assert.ok(inArea(px,pz,court))
      assert.ok(!world.wall(px,pz,1.4))
    }
  }
})

test('the wash office faces Charivna and keeps the industrial roof at every distance',async()=>{
  const {sample}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function sample(b,height,lod){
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
  const roof=roofTop(world,wash)
  assert.equal(roof.style.levels,1)
  for(const lod of [0,1,2]){
    const {doors,top}=sample(wash,world.height,lod)
    // The renderer uses 14 cm for the cap of a small building. Flight
    // clearance reserves 20 cm, so the drawn edge is 6 cm below the deck.
    assert.ok(Math.abs(top-(roof.eaves-.06))<.001)
    assert.ok(top<roof.top)
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [{nx,nz,name,x,z}]=doors
    assert.equal(name,'Автомийка')
    assert.ok(nx<-.55&&nz<-.8)
    assert.ok(!world.wall(x+nx,z+nz,.38))
  }
})
