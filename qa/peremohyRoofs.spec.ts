import {roofDeck,roofTop} from '../src/roofTops.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {world,buildBuildings} from './passageGeometry.mjs'
import type {Building} from '../src/types.ts'

// Independent OSM inventory from the photo comparison in docs/places/peremohy-roofs.md.
const surveyed=[164433968,164372379,164372383,115537698,164372378,164372382,164372375,
  118587481,113560159,116446848,118587483,118587484]
const houses=new Map<number,Building>(world.city.buildings.map((b:Building)=>[b.id,b]))

function slopes(house:Building,lod:0|1|2){
  const group=buildBuildings([house],world.height,lod,world.doors)
  const base=house.p.reduce((s,[x,z])=>s+world.height(x,z),0)/house.p.length
  let sloped=0
  for(const mesh of group.children){
    if(!('geometry' in mesh))continue
    const {attributes:{position:p},index}=mesh.geometry
    for(let j=0;j<(index?.count??p.count);j+=3){
      const [a,b,c]=[0,1,2].map(k=>index?.getX(j+k)??j+k)
      const h=[a,b,c].map(i=>p.getY(i))
      if(Math.min(...h)<base+house.levels!*2.9||Math.max(...h)-Math.min(...h)<.7)continue
      sloped+=Math.abs((p.getX(a)-p.getX(c))*(p.getZ(b)-p.getZ(c))-(p.getX(b)-p.getX(c))*(p.getZ(a)-p.getZ(c)))/2
    }
    mesh.geometry.dispose()
  }
  return sloped
}

for(const id of surveyed)test('surveyed roof follows both wings at all distances '+id,()=>{
  const house=houses.get(id)!
  assert.equal(house.type,'apartments')
  const area=Math.abs(house.p.reduce((sum,[x,z],i,p)=>{
    const [u,v]=p[(i+1)%p.length]
    return sum+x*v-z*u
  },0))/2
  for(const lod of [0,1,2] as const){
    const slope=slopes(house,lod)
    assert.ok(slope>area*.64&&slope<area*1.15,`${id} LOD ${lod}: ${slope} over footprint ${area}`)
  }
})

test('the surveyed eaves do not spill onto five-storey neighbours',()=>{
  for(const id of [164372340,122371491,164372318])assert.ok(slopes(houses.get(id)!,2)<1)
})

test('the helicopter clears surveyed ridges instead of landing at the eaves',()=>{
  for(const id of surveyed){
    const house=houses.get(id)!
    const roof=roofTop(world,house)
    assert.equal(roofDeck(house,roof),undefined,String(id))
    assert.ok(roof.pitched&&roof.top>=roof.eaves+3,String(id))
  }
})
