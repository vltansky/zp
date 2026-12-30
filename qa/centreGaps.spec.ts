import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,inArea,isDrive,isRail,nearest} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {gardenType,festivalXY} from '../src/plantingPlan.ts'
import {planterBlocked} from '../src/civicPlan.ts'
import {carBlocked} from '../src/parking.ts'
import {curbTrade} from '../src/curbPlan.ts'
import {boards,centreBarriers,cross,dryPool,dryPoolSize,fair,fairStalls,flagpoles,flowerId,flowerPosts,flowerStalls,lowWingId,drumId,market,marketSize,
  tallWingId,toyCars,toyTent} from '../src/centre/plan.ts'
import {banners,beds,buses,dealerId,fuelShopId,priceBoards,ruinWalls} from '../src/centre/worksPlan.ts'
import type {Point} from '../src/types.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details','signals','trees').world
const gap=([x,z]:Point)=>Math.min(...world.near(x,z).edges.filter(e=>(isDrive(e.r)||isRail(e.r))&&!e.r.bridge)
  .map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2))
const obstacle=buildLandmarkObstacles(world.city)
const solid=([x,z]:Point)=>world.wall(x,z,.34)||!!obstacle(x,z,.34,world.ground(x,z))
const ids=[flowerId,drumId,tallWingId,lowWingId,dealerId,fuelShopId]

test('nothing near the centre stands on a carriageway or a tram track',()=>{
  const {width:W,depth:D}=marketSize,{width:w,depth:d}=dryPoolSize
  const points:Point[]=[...boards.map(([x,z]):Point=>[x,z]),...toyCars.map(([x,z]):Point=>[x,z]),toyTent,...flagpoles.map(({p})=>p),cross.p,
    ...flowerPosts.map(s=>market(s,.1)),market(0,D),market(W,D),dryPool(0,0),dryPool(w,0),dryPool(w,d),dryPool(0,d),
    ...fairStalls.map(({s,t})=>fair(s,t)),...world.city.buildings.filter(b=>ids.includes(b.id)).flatMap(b=>b.p),
    ...world.city.details!.filter(r=>r.id.startsWith('dorm/fence')).flatMap(r=>r.p)]
  assert.deepEqual(points.filter(p=>gap(p)<.4),[])
})

test('Festival Square retains both pairs across Sobornyi and keeps the right lawn walkable',()=>{
  const lawn=world.city.areas.find(a=>gardenType(a)==='civic'&&inArea(...festivalXY(42,34),a))!
  const pair=flagpoles.filter(f=>f.lawn),avenue=flagpoles.filter(f=>!f.lawn)
  assert.deepEqual(avenue.map(f=>f.flag),['state','city'])
  assert.deepEqual(pair.map(f=>f.flag),['state','crimson'])
  for(const {p} of flagpoles)assert.ok(solid(p),'missing pole at '+p)
  for(const [i,{p,height}] of pair.entries()){
    assert.ok(inArea(...p,lawn)&&!planterBlocked(...p,.5))
    assert.ok(distance(p,festivalXY(38+6*i,42))<.1)
    assert.ok(height>17&&height<20)
    for(const e of world.near(...p).edges)if(e.r.type==='footway')
      assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.5)
  }
  assert.ok(!solid(festivalXY(41,42)))
  assert.ok(distance(avenue[0].p,pair[0].p)>80)
})

test('the new buildings do not cross their neighbours',()=>{
  const made=world.city.buildings.filter(b=>ids.includes(b.id))
  assert.equal(made.length,6)
  for(const b of world.city.buildings)if(!ids.includes(b.id))for(const m of made)
    assert.ok(!b.p.some(p=>m.p.some(q=>distance(p,q)<2)),`${b.id} touches ${m.id}`)
})

test('both markets trade, and every seller has a table and room to stand',()=>{
  const at=(p:Point)=>curbTrade(world,world.near(...p)).stalls.some(s=>distance([s.x,s.z],p)<.01)
  assert.deepEqual(flowerStalls.filter(([s,t])=>!at(market(s,t))),[])
  assert.deepEqual(fairStalls.filter(({s,t})=>!at(fair(s,t))).length,0)
})

test('weekend market tents and vendors leave the mapped footways open',()=>{
  const clear=([x,z]:Point,r:number)=>{
    for(const e of world.near(x,z).edges){
      if(e.r.type!=='footway'||e.r.bridge)continue
      assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>=e.r.w/2+r,`market at ${x},${z} on walk ${e.r.id}`)
    }
  }
  assert.equal(fairStalls.length,26)
  const tents=fairStalls.filter(f=>f.tent).map(f=>fair(f.s,f.t))
  assert.equal(tents.length,8)
  let posts=0
  centreBarriers(world.city,(a,b,r)=>{
    if(distance(a,b)>0||!tents.some(p=>distance(a,p)<2))return
    clear(a,r)
    posts++
  })
  assert.equal(posts,4*tents.length)
  for(const {s,t} of fairStalls){
    const p=fair(s,t)
    clear(p,.78) // the table extends .42 m to each side with a .36 m collision radius
    const vendor=curbTrade(world,world.near(...p)).posts.find(({stall})=>stall&&distance([stall.x,stall.z],p)<.01)
    assert.ok(vendor)
    clear([vendor.x,vendor.z],.31)
  }
})

test('the weekend market keeps both footways at the circus end clear of parked cars',()=>{
  const lot=world.city.areas.find(a=>a.parking?.id===flowerId)!.parking!
  const cars=lot.cars.map(([x,z])=>world.near(x,z).parked.find(c=>c.x===x&&c.z===z)!)
  assert.equal(cars.length,18)
  assert.ok(cars.every(Boolean))
  const seen=new Set<number>()
  for(const car of cars){
    for(const e of world.near(car.x,car.z).edges){
      if(e.r.type!=='footway'||e.r.bridge)continue
      const p=nearest(car.x,car.z,e.a,e.b)
      if(distance(p,[car.x,car.z])>4)continue
      seen.add(e.r.id)
      // The nearest point to the centre may miss a bumper at an angle.
      const at=distance(e.a,p)
      for(let d=Math.max(0,at-4);d<=Math.min(e.len,at+4);d+=.05){
        const x=e.a[0]+(e.b[0]-e.a[0])*d/e.len,z=e.a[1]+(e.b[1]-e.a[1])*d/e.len
        assert.ok(!carBlocked(car,x,z,e.r.w/2),'parked car on walk '+e.r.id)
      }
    }
  }
  assert.deepEqual([...seen].sort(),[1243760476,803669939])
})

test('a walker can enter the flower market and cannot cross its canvas or the dorm fence',()=>{
  assert.ok(!solid(market(8.75,.1)),'the way in is open')
  assert.ok(!solid(market(8.75,6)),'the yard is open')
  assert.ok(solid(market(.1,9))&&solid(market(16.9,9)))
  assert.ok(solid([1845,311])&&solid(cross.p)&&solid(flagpoles[0].p))
})

test('both walks of the art exhibition stay passable',()=>{
  for(const line of [[[1422.92,483.6],[1444.6,455.12],[1464.44,427.24]],[[1429.73,488.94],[1451.58,460.91],[1472.86,434.45]]] as Point[][])
    for(let i=1;i<line.length;i++)for(let t=0;t<=1;t+=.02){
      const [a,b]=[line[i-1],line[i]],p:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
      assert.ok(!boards.some(([x,z])=>distance([x,z],p)<1.6),`a board on the walk at ${p}`)
    }
})

test('the second ring keeps the lanes, the tram and the walks free',()=>{
  const details=world.city.details!,own=/^(dynamo\/fence|halt174|navigator)/
  const fuel=details.find(r=>r.id==='fuel/navigator')!.fuel!
  const points:Point[]=[...banners,...priceBoards,...beds.flat(),...ruinWalls.flatMap(([a,b])=>[a,b]),...fuel.fixtures.map(f=>f.p),
    ...details.filter(r=>own.test(r.id)).flatMap(r=>r.p)]
  assert.deepEqual(points.filter(p=>gap(p)<.35).map(p=>[...p,gap(p)]),[])
  assert.deepEqual(buses.filter(b=>gap(b.p)<1.4||world.wall(...b.p,1.3)),[])
})

test('every new ground lies clear of buildings and carriageways',()=>{
  for(const id of ['dynamo/pitch','dynamo/training','school78/field','school27/field','school25/field','school27/yard','budivelnyk/field']){
    const pitch=world.city.details!.find(r=>r.id===id)!
    for(const p of pitch.p)assert.ok(gap(p)>0&&!world.city.buildings.some(b=>inArea(...p,{type:'yard',p:b.p})),`${id} at ${p}`)
  }
})
