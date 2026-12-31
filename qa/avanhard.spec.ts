import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {importSource} from './mount.mjs'
import {shopfronts} from '../src/storefronts.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {inArea} from '../src/geography.ts'
import {squarePaving,squareFixtures,squarePoint,withAvanhardSquare} from '../src/places/scenery/avanhard.ts'

const {world,city}=packedWorld

test('the two Avanhard rows face paved walks and each lamp or seat has one owner',()=>{
  const once=withAvanhardSquare(city)
  assert.equal(withAvanhardSquare(once),once)
  assert.equal(once.buildings,city.buildings)
  assert.equal(once.roads,city.roads)
  assert.equal(squareFixtures.filter(f=>f.kind==='seat').length,6)
  assert.equal(squareFixtures.filter(f=>f.kind==='lamp').length,6)
  for(const i of [23,24])for(const f of parkWalks(world,world.near(i*128+1,-4940)))
    if(f.kind==='seat')assert.ok(!squarePaving.some(a=>inArea(f.x,f.z,a)),'no inferred seats across the paths')
  for(const f of squareFixtures){
    const {x,z,a}=f
    const c=world.near(x,z)
    assert.equal(parkWalks(world,c).filter(q=>q.x===x&&q.z===z).length,1)
    if(f.kind==='seat'){
      const u=x+2.3*Math.sin(a),v=z+2.3*Math.cos(a)
      assert.ok(c.areas.some(p=>p.type==='pedestrian'&&inArea(u,v,p)))
      assert.ok(!world.wall(u,v,.32))
    }
  }
})

test('the hedge has two transverse crossings and a clear passage to the tram',()=>{
  const hedges=world.city.details!.filter(d=>String(d.id).startsWith('avanhard/'))
  assert.equal(hedges.length,4)
  for(const hedge of hedges)assert.equal(hedge.fenceType,'hedge')
  for(const s of [10,24])for(let d=1;d<=(s===10?49:62);d+=.5)
    assert.ok(!world.wall(...squarePoint(s,d),.37),String([s,d]))
  for(const d of [16,34.5,48.5])for(let s=10;s<=24;s+=.5)
    assert.ok(!world.wall(...squarePoint(s,d),.37),String([s,d]))
})

test('Avanhard keeps one name and three doorways, all on the paved square side',async()=>{
  const b=world.city.buildings.find(b=>b.id===311086456)!
  const fronts=shopfronts.get(b)!
  assert.equal(fronts.size,1)
  assert.deepEqual(fronts.get(b.p[1])?.map(f=>f.name),['Авангард'])
  assert.equal(buildingStyle(b).levels,1)
  const {sample}=await importSource(`
    import {batches} from './src/masonry.ts'
    import {doorways} from './src/doorways.ts'
    import {shopfronts,clockwise} from './src/storefronts.ts'
    import {buildingHooks} from './src/places/registry.ts'
    export function sample(building,entries,lod){
      const b=batches(),doors=[]
      doorways.set(b,doors)
      shopfronts.set(building,entries)
      const ok=buildingHooks.get(building.id).facade({building,b,ring:clockwise(building.p),lod,bottom:-1,top:5.3,elevation:()=>0})
      return {ok,doors}
    }`)
  for(const lod of [0,1,2]){
    const {ok,doors}=sample(b,fronts,lod)
    assert.ok(ok)
    if(lod)continue
    assert.equal(doors.length,3)
    assert.deepEqual(doors.map(({name}:{name?:string})=>name).filter(Boolean),['Авангард'])
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx<-.32&&nz<-.93)
      for(let d=.5;d<10;d+=.25){
        assert.ok(inArea(x+nx*d,z+nz*d,squarePaving[0]))
        assert.ok(!world.wall(x+nx*d,z+nz*d,.32))
      }
    }
  }
})
