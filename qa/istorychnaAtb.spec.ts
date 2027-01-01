import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {roofTop} from '../src/roofTops.ts'
import {surveyWorld} from './surveyWorld.ts'
import {shopfronts,shopDoor,walls} from '../src/storefronts.ts'
import {chainFor} from '../src/chains.ts'

for(const [source,{world}] of [['survey',surveyWorld],['packed',packedWorld]] as const)
test('Istorychna 22 has a residential slab behind the low street wing in '+source,()=>{
  const slab=world.city.buildings.find(b=>b.id===311769692)!
  const b=world.city.buildings.find(b=>b.id===-311769692)!
  assert.equal(slab.number,'22')
  assert.equal(slab.type,'apartments')
  assert.deepEqual([b.p[2],b.p[3]],[slab.p[0],slab.p[3]])
  const tall=roofTop(world,slab),low=roofTop(world,b)
  assert.equal(tall.style.levels,9)
  assert.equal(tall.style.block,'panel')
  assert.equal(low.style.levels,1)
  assert.ok(tall.eaves-low.eaves>20)
  assert.equal(low.pitched,false)
  for(const shape of [b,slab]){
    const [a,c]=[shape.p[0],shape.p[2]]
    assert.ok(world.wall((a[0]+c[0])/2,(a[1]+c[1])/2,.32))
  }
  const front=shopfronts.get(b)!
  const bay=front.get(b.p[0])![0]
  assert.equal([...front.values()].flat().length,1)
  assert.equal(bay.name,'АТБ')
  assert.equal(chainFor(bay.source)?.id,'atb')
  assert.ok('node' in bay.source&&bay.source.node===10961954482)
  const {a,end,length}=walls(b).find(w=>w.a===b.p[0])!
  assert.equal(end,b.p[5])
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length,x=shopDoor(bay)
  for(let d=.5;d<=6;d+=.25)assert.ok(!world.wall(a[0]+u*x-v*d,a[1]+v*x+u*d,.32))
})

test('the low wing has no door through the common wall at Istorychna 22',async()=>{
  const {buildBuildings}=await import('./passageGeometry.mjs')
  const {world}=packedWorld
  const wing=world.city.buildings.find(b=>b.id===-311769692)!
  const mesh=buildBuildings([wing],world.height,0)
  const doors=mesh.userData.doors
  assert.ok(doors.some((d:{name:string})=>d.name==='АТБ'))
  for(const {x,z,nx,nz} of doors)assert.ok(!world.wall(x+nx*.9,z+nz*.9,.32))
  mesh.traverse(o=>{if('geometry' in o)o.geometry.dispose()})
})
