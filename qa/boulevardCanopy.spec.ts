import {packedWorld} from './packedWorld.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {farAlley} from '../src/boulevard.ts'
import {distance,nearest,inArea} from '../src/geography.ts'
import {pavement,onPaving} from '../src/pavement.ts'
import {boulevardCanopy} from '../src/boulevardCanopy.ts'
import {parkWalks} from '../src/parkWalks.ts'

const {world}=packedWorld
test('both boulevards have planted verges clear of streets and paths',()=>{
  const all=[...world.cells.values()].flatMap(c=>parkWalks(world,c).filter(t=>t.kind==='tree'))
  const extra=[...world.cells.values()].flatMap(c=>{
    const trees=boulevardCanopy(world,c)
    for(const {x,z} of trees){
      assert.ok(!inArea(x,z,{type:'pedestrian',p:farAlley}),`tree on promenade at ${x},${z}`)
      assert.equal(c,world.near(x,z))
      const {walks,margins}=pavement(world,c)
      assert.ok(!onPaving(walks,x,z)&&!onPaving(margins,x,z))
      assert.ok(!world.wall(x,z,3)&&!world.wet(x,z))
      for(const e of c.edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+1.2)
    }
    return trees
  })
  assert.ok(extra.filter(t=>Math.hypot(t.x+857,t.z+1632)<34).length>=7)
  console.log('inferred crowns',extra.length)
  for(const [x,z] of [[-296,819],[-577,1160],[257,169],[-857,-1574],[-976,-1440]]){
    const near=[...all,...extra].filter(p=>Math.hypot(x-p.x,z-p.z)<65)
    console.log(x,near.length)
    assert.ok(near.length>=15,String(x))
  }
})

test('Belfort has canopy along both halves of the mapped promenade',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[-4059,-2645],[-3939,-2494]]){
    assert.ok(trees.some(t=>Math.hypot(t.x-x,t.z-z)<65),String(x))
  }
})

test('Tbiliska approach has two planted banks and a clear walkway',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
    .filter(t=>Math.hypot(t.x+690,t.z-1185)<32)
  assert.ok(trees.filter(t=>t.z<1180).length>=4)
  assert.ok(trees.filter(t=>t.z>1194).length>=4)
})

test('courtyard canopy continues on both sides of the Vernadskyi and school paths',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z,yaw] of [[3796.72,2133.19,-.699],[2874.36,1479.52,-.894]]){
    const banks=[0,0]
    for(const t of trees){
      const dx=t.x-x,dz=t.z-z
      const u=dx*Math.sin(yaw)-dz*Math.cos(yaw),v=dx*Math.cos(yaw)+dz*Math.sin(yaw)
      if(u>=0&&u<=46&&Math.abs(v)<17)banks[Number(v>0)]++
    }
    assert.ok(Math.min(...banks)>=2,JSON.stringify({x,banks}))
  }
})

test('the bridge landing and the bank across University have canopies beyond the pedestrian corridor',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  const bank=trees.filter(t=>Math.hypot(t.x+2781,t.z-3412)<35)
  assert.ok(bank.length>=9,'shoreline was left bare')
  assert.ok(trees.filter(t=>Math.hypot(t.x-5107,t.z-3572)<25).length>=3)
  assert.ok(trees.filter(t=>Math.hypot(t.x-2336,t.z-1220)<24).length>=3)
})

test('the shopfronts have continuous paving across page seams without paving the opposite planting strip',async()=>{
  const {paved}=await import('../src/groundGrid.ts')
  for(const [x,z] of [[3798,2180],[3795,2175.95],[3795,2176.05],[5086,3568],[2330,1238]]){
    assert.ok(paved(x,z),String(x))
  }
  assert.ok(!paved(5107,3572))
})

test('campus walks keep planted verges beside the clear pedestrian route',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[5054,2742],[5125,2815],[5246,3534],[1010,121],[1706,1570]]){
    const count=trees.filter(t=>Math.hypot(t.x-x,t.z-z)<37).length
    assert.ok(count>=3,JSON.stringify({x,z,count}))
  }
})

test('the three paved approaches keep small planting pockets outside the walking line',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[5620,6218],[1875,469]]){
    const count=trees.filter(t=>Math.hypot(t.x-x,t.z-z)<37).length
    assert.ok(count>=2,JSON.stringify({x,z,count}))
  }
})

test('station and shopping centre islands cut out only the planted part of the forecourt',async()=>{
  const {inPlantingIsland}=await import('../src/frontageSurvey.ts')
  const {paved}=await import('../src/groundGrid.ts')
  for(const [x,z] of [[5601,6220],[1636,803]]){
    assert.ok(inPlantingIsland(x,z))
    assert.ok(!paved(x,z))
  }
  for(const [x,z] of [[5620,6218],[1627,806]])assert.ok(!inPlantingIsland(x,z))
})

test('paved bands meet the corner shops while the planted edge stays separate',async()=>{
  const {onFrontage}=await import('../src/frontageSurvey.ts')
  for(const [x,z] of [[-440,-940],[-406,-982],[3826,2220],[4175,2629],[5234,3950]]){
    assert.ok(onFrontage(x,z),String(x))
  }
  assert.ok(!onFrontage(-399,-971))
  assert.ok(!onFrontage(3811,2225))
})

test('the medical campus and stadium approaches retain shade away from the main doorway',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  for(const [x,z] of [[388,1525],[-1059,-1132],[-769,-34]]){
    const count=trees.filter(t=>Math.hypot(t.x-x,t.z-z)<35).length
    assert.ok(count>=3,JSON.stringify({x,z,count}))
  }
})

test('the shops on both sides of Parkovyi leave the crossing between the two aprons',async()=>{
  const {onFrontage}=await import('../src/frontageSurvey.ts')
  assert.ok(onFrontage(-1056,-1434))
  assert.ok(onFrontage(-952,-1345))
  assert.ok(!onFrontage(-1006,-1386))
  assert.ok(!onFrontage(-1063,-1425))
})

test('inferred canopy yields to the separate verge survey across the whole city',async()=>{
  const {vergeCrowns}=await import('../src/vergeCrowns.ts')
  const surveyed=[...vergeCrowns.values()].flat()
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  const conflicts=trees.filter(({x,z})=>surveyed.some(([u,v])=>(x-u)**2+(z-v)**2<3.4**2))
  assert.equal(conflicts.length,0)
})

test('long open approaches retain the banks by the station and Lokomotyv without filling the museum slope',()=>{
  const trees=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
  function near(x:number,z:number){return trees.filter(t=>Math.hypot(t.x-x,t.z-z)<19)}
  for(const [x,z] of [[5560,3245],[5161,2860]])assert.ok(near(x,z).length>=2,String(x))
  assert.equal(near(-2843,-1200).length,0)
})

test('shaded fountain courtyards retain a clear circuit outside each rim',async()=>{
  const {buildLandmarkObstacles}=await import('../src/landmark-collision.ts')
  const solid=buildLandmarkObstacles(world.city)
  for(const way of [414358447,495201201]){
    const {p}=world.city.items.find(i=>i.basin?.way===way)!
    const grove=[...world.cells.values()].flatMap(c=>boulevardCanopy(world,c))
      .filter(t=>distance([t.x,t.z],p)<32)
    assert.ok(grove.length>=4,String(way))
    for(const {x,z} of grove)assert.ok(!solid(x,z,2),String([x,z]))
  }
})
