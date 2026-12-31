import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'
import {shopDoor,visibleFronts,walls} from '../src/storefronts.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

test('Epitsentr has one signed entrance on the long wall facing the parking aisles',()=>{
  const {world}=packedWorld
  const b=world.city.buildings.find(b=>b.id===199519505)!
  assert.equal(b.p.length,24)
  const {rise,levels}=buildingStyle(b)
  assert.ok(Math.abs(rise*levels+.66-11.3)<.01)
  const fronts=visibleFronts(b)!
  const [shop]=fronts.get(b.p[8])!
  assert.equal(shop.name,'Епіцентр К')
  assert.equal([...fronts.values()].flat().filter(f=>f.name===shop.name).length,1)
  const {a,end,length}=walls(b).find(f=>f.a===b.p[8])!
  assert.equal(end,b.p[7])
  const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
  const x=a[0]+u*shopDoor(shop),z=a[1]+v*shopDoor(shop)
  assert.ok((3335-x)*-v+(3398-z)*u>20)
  for(let t=.4;t<=6;t+=.2)assert.ok(!world.wall(x-t*v,z+t*u,.32))
  assert.ok(world.wall(x+.5*v,z-.5*u,.32))
})

test('the main canopy and its door stay on the same parking edge at all detail levels',async()=>{
  const {sample}=await importSource(`
    import {doorways} from './src/doorways.ts'
    import {buildingHooks} from './src/places/registry.ts'
    import {batches} from './src/masonry.ts'
    import {clockwise,shopfronts} from './src/storefronts.ts'
    export function sample(building,fronts,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,fronts)
      const ok=buildingHooks.get(building.id).facade({b,building,ring:clockwise(building.p),
        bottom:-1,y:0,top:11.3,elevation:()=>0,lod})
      return {ok,doors,points:b.plain.positions}
    }`)
  const b=packedWorld.world.city.buildings.find(b=>b.id===199519505)!
  for(const lod of [0,1,2]){
    const {ok,doors,points}=sample(b,visibleFronts(b),lod)
    assert.ok(ok&&points.length>0&&points.every(Number.isFinite))
    assert.equal(doors.length,lod?0:1)
    for(const {nx,nz,name,kind} of doors){
      assert.ok(nx>.55&&nz<-.78)
      assert.equal(kind,'shop')
      assert.equal(name,'Епіцентр К')
    }
  }
})
