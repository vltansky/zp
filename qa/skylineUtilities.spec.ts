import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {skylineWalls} from '../src/riverSkyline.ts'

const {city,world}=surveyWorld

test('the historic water tower is mapped once with solid lobes and a free public street',()=>{
  const towers=city.buildings.filter(b=>b.type==='water_tower')
  assert.deepEqual(towers.map(t=>t.id),[1331463300])
  const tower=world.city.buildings.find(b=>b.id===1331463300)!
  assert.equal(tower.p.length,16)
  assert.equal(world.wall(6030.2,6184.4,.3),true)
  assert.equal(world.wall(6032.3,6192.5,.3),true)
  assert.equal(world.wall(6038,6193.2,.3),false)
  const far=skylineWalls([tower],()=>20)
  assert.ok(Math.max(...far.positions.filter((_,i)=>i%3===1))>35)
})

test('the six public river silhouettes share their planted feet with collision',async()=>{
  const {buildLandmarkObstacles}=await import('../src/landmark-collision.ts')
  const {riverMastSites}=await import('../src/riverMastPlan.ts')
  const blocked=buildLandmarkObstacles(city)
  assert.deepEqual(riverMastSites.map(group=>group.length),[3,3])
  for(const group of riverMastSites)for(const mast of group){
    assert.equal(mast.feet.length,4)
    assert.equal(blocked(...mast.p,.3),false)
    for(const foot of mast.feet){
      assert.equal(world.wet(...foot),false)
      assert.equal(blocked(...foot,.3),true)
    }
  }
})

test('Ivanova keeps the octagonal tower and the yard before the supermarket',async()=>{
  const {packedWorld:{world}}=await import('./packedWorld.ts')
  const towers=world.city.buildings.filter(b=>b.type==='water_tower')
  assert.deepEqual(towers.map(b=>b.id).sort(),[1331463300,1550175785])
  const tower=towers.find(b=>b.id===1550175785)!
  assert.equal(tower.p.length,8)
  assert.equal(tower.levels,3)
  assert.equal(tower.material,'brick')
  assert.ok(!world.city.buildings.some(b=>b.id===93_000_027_547))
  for(const [x,z] of [[5674,2194],...tower.p])assert.ok(world.wall(x,z,.32))
  for(let z=2159;z<=2187;z++)assert.ok(!world.wall(5671,z,1.25))
  for(let x=5640;x<=5685;x++)assert.ok(!world.wall(x,2203,1.25))
  for(const [x,z] of [[5667,2194],[5681,2194],[5674,2201],[5674,2187]])assert.ok(!world.wall(x,z,.32))
  const {roofTop,roofDeck}=await import('../src/roofTops.ts')
  const roof=roofTop(world,tower)
  assert.equal(roofDeck(tower,roof),undefined)
  const {importSource}=await import('./mount.mjs')
  const {sample}=await importSource(`
    import {buildBuildings} from './src/buildings.ts'
    export function sample(tower,height,lod){
      const group=buildBuildings([tower],height,lod)
      let top=-Infinity,triangles=0
      group.traverse(({geometry:g})=>{
        if(!g)return
        g.computeBoundingBox()
        top=Math.max(top,g.boundingBox.max.y)
        triangles+=(g.index??g.attributes.position).count/3
        g.dispose()
      })
      return {top,triangles}
    }`)
  const far=skylineWalls([tower],world.height)
  const peak=Math.max(...far.positions.filter((_,i)=>i%3===1))
  for(const lod of [0,1,2]){
    const {top,triangles}=sample(tower,world.height,lod)
    assert.ok(Math.abs(top-peak)<.01&&top<roof.top)
    assert.ok(triangles>0&&triangles<1000,String(triangles))
  }
})
