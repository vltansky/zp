import {Player} from '../src/motion.ts'
import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,inside,isDrive,nearest} from '../src/geography.ts'
import {buffer,laneGate,siding,worksGate} from '../src/institutePlan.ts'
import {domovychokId,pavilionPoint} from '../src/places/scenery/panoramaCorners.ts'
import {boothId,fenceRuns,groundsPoint,schoolId,wicket} from '../src/places/scenery/sportsSchoolPlan.ts'
import type {Point} from '../src/types.ts'

const {world}=surveyWorld
const parked=[...new Set([...world.cells.values()].flatMap(c=>c.parked))]
const detail=(id:string)=>world.city.details!.filter(d=>d.id.startsWith(id))

test('the sports ground fence stands along 12 Квітня and its gate and wicket stay open (#189)',()=>{
  for(const u of [-2,-1,0,1,2,(wicket[0]+wicket[1])/2])for(let d=-3;d<3;d+=.25)
    assert.ok(!world.wall(...groundsPoint(u,d),.32),`gate blocked at ${u}, ${d}`)
  for(const run of fenceRuns)for(let i=1;i<run.length;i++)
    assert.ok(world.wall(...groundsPoint((run[i-1][0]+run[i][0])/2,(run[i-1][1]+run[i][1])/2),.32),'gap in the fence')
  for(const id of [schoolId,boothId])assert.ok(world.city.buildings.some(b=>b.id===id))
})

test('new fences, walls, fridges and buildings keep every carriageway clear',()=>{
  const ids=['april/','krut/173-wall','krut/kiosk','stalevariv/112','peremohy/127','zieit/works','zieit/lane-wall']
  for(const d of ids.flatMap(detail)){
    const points=d.p.length>1?d.p.slice(1).flatMap((b,i)=>[0,.25,.5,.75,1].map((t):Point=>[d.p[i][0]+(b[0]-d.p[i][0])*t,d.p[i][1]+(b[1]-d.p[i][1])*t])):d.p
    for(const p of points)for(const e of world.near(...p).edges)
      if(isDrive(e.r))assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2,`${d.id} stands on road ${e.r.id} at ${p}`)
  }
  for(const id of [boothId,domovychokId]){
    const b=world.city.buildings.find(o=>o.id===id)!
    for(const p of b.p)for(const e of world.near(...p).edges)
      if(isDrive(e.r))assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+.3,`${id} is on road ${e.r.id}`)
  }
})

test('cars in the institute lots stand in rows, square to them or along them (#186)',()=>{
  const cars=parked.filter(c=>c.x>-3190&&c.x< -3110&&c.z<-2360&&c.z>-2390)
  assert.ok(cars.length>=12,'too few cars: '+cars.length)
  const row:Point=[14.19,-10.2],length=Math.hypot(...row)
  for(const c of cars){
    const along=Math.abs((c.dx*row[0]+c.dz*row[1])/length)
    assert.ok(along<.05||along>.98,`car at ${c.x}, ${c.z} stands askew: ${along}`)
  }
})

test('the lane behind the court is a dead end and the siding runs on to a stop (#185, #187)',()=>{
  const mid:Point=[(laneGate[0][0]+laneGate[1][0])/2,(laneGate[0][1]+laneGate[1][1])/2]
  assert.ok(world.wall(...mid,.6),'the works gate is open')
  assert.ok(parked.filter(c=>c.x< -3195&&c.x> -3240&&c.z<-2350&&c.z>-2385).length>=4,'nobody parks by the dead end')
  assert.deepEqual(siding[0],buffer)
  for(let i=1;i<siding.length;i++){
    const [a,b]=[siding[i-1],siding[i]]
    for(let t=0;t<=1;t+=.05){
      const p:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
      assert.ok(!world.city.buildings.some(o=>inside(...p,o.p)),'the track runs into a building at '+p)
    }
  }
  assert.ok(worksGate[0][1]>-2346&&worksGate[1][1]< -2350,'the gate misses the track')
})

test('ЗНП has a canopy on posts, a low shop and a free lane between the pumps (#125)',()=>{
  const [canopy]=detail('fuel/1585450814')
  assert.ok(canopy?.fuel)
  assert.ok(!world.city.buildings.some(b=>b.id===1585450814),'the canopy is still a house')
  assert.equal(world.city.buildings.find(b=>b.id===354865183)!.levels,1)
  const {p:[x,z],angle,depth,width}=canopy.fuel,c=Math.cos(angle),s=Math.sin(angle)
  for(let v=1;v<depth-1;v+=.5)assert.ok(!world.wall(x+c*width/2-s*v,z+s*width/2+c*v,1),'the lane under the canopy is blocked at '+v)
})

test('ЗНП leaves the mapped turn and exit clear in both directions',()=>{
  const driver=new Player(world)
  for(const id of [119569156,763046214,763046215]){
    const [a,b]=world.city.roads.find(r=>r.id===id)!.p
    for(const [[x,z],[u,v]] of [[a,b],[b,a]]){
      const length=Math.hypot(u-x,v-z),c=(u-x)/length,s=(v-z)/length,yaw=Math.atan2(c,-s)
      for(let t=0;t<=length;t+=.2){
        assert.ok(driver.free(x+t*c,z+t*s,true,yaw),'driveway '+id+' at '+t)
      }
      if(id!==763046215)continue
      const car=new Player(world)
      car.board(0)
      car.x=x;car.z=z;car.yaw=yaw;car.y=world.ground(x,z)
      const progress=()=>(car.x-x)*c+(car.z-z)*s
      for(let t=0;t<300&&progress()<length;t++)car.tick(1/60,1,0,false,false,false)
      assert.ok(progress()>=length,'exit blocked at '+[car.x,car.z])
    }
  }
})

test('the round pavilion on Сталеварів leaves the walk round it free (#154)',()=>{
  assert.ok(world.wall(...pavilionPoint(0,4),.3))
  for(const u of [-4.4,4.4])for(let d=-2;d<9;d+=.5)assert.ok(!world.wall(...pavilionPoint(u,d),.32),`walk blocked at ${u}, ${d}`)
})

test('Kosmichna keeps the 2016 grove clear of the later supermarket and its access lane open',()=>{
  const site=surveyWorld.city.buildings.find(b=>b.id===796963744)!
  assert.ok(site)
  assert.ok(!world.city.buildings.some(b=>b.id===site.id))
  const stems=world.city.items.filter(i=>i.type==='tree'&&inside(...i.p,site.p))
  assert.equal(stems.length,12)
  for(const id of [195056728,195056732,195056734,195056740])
    assert.ok(world.city.buildings.some(b=>b.id===id))
  for(let t=.1;t<1;t+=.05)
    assert.ok(!world.wall(9170.11+18.18*t,7164.96-85.32*t,1))
})
