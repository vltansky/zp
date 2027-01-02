import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,inArea,nearest} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {allowsKerbParking} from '../src/parking.ts'
import {withPanoramaCorners} from '../src/places/scenery/panoramaCorners.ts'
import {busRoads} from '../src/busNetwork.ts'
import {surveyWith} from './surveyWith.ts'

const {city,world}=surveyWith('details')

test('inferred kerb rows leave arterial roads and transit routes clear, including 7 m one-way roads',()=>{
  const main=city.roads.filter(r=>['primary','secondary','tertiary'].includes(r.type)||busRoads.has(r.id))
  for(const id of [57014793,226883157]){
    const road=main.find(r=>r.id===id)!
    assert.ok(road.oneway&&road.w===7)
  }
  assert.deepEqual(main.filter(allowsKerbParking).map(r=>r.id),[])
  assert.ok(city.roads.some(r=>r.type==='residential'&&allowsKerbParking(r)))
})

test('mapped lots by Pravdy, the stadium and the boulevard have parked vehicles',()=>{
  for(const id of [1451573420,1441597770,1441597768,804240755]){
    const lot=city.areas.find(a=>a.parking?.id===id)!
    assert.ok(lot.parking!.cars.some(([x,z])=>world.near(x,z).parked.some(c=>c.x===x&&c.z===z)),String(id))
  }
})
test('collisions live on both sides of a tile boundary with only one draw owner',()=>{
  const cars=new Set([...world.cells.values()].flatMap(cell=>cell.parked))
  assert.ok(cars.size>1000)
  let seams=0
  for(const c of cars){
    assert.ok(world.near(c.x,c.z).areas.some(a=>a.type==='parking'&&inArea(c.x,c.z,a)))
    const center=world.near(c.x,c.z)
    for(const u of [-2,0,2]){
      const x=c.x+u*Math.cos(c.yaw),z=c.z-u*Math.sin(c.yaw)
      assert.ok(world.wall(x,z,.19))
      const page=world.near(x,z)
      if(page!==center){seams++;assert.ok(page.parked.includes(c))}
    }
    assert.equal([...center.parked].filter(p=>distance([p.x,p.z],[c.x,c.z])<.03).length,1)
  }
  assert.ok(seams>10)
})

test('parked cars use the traffic models in every share',async()=>{
  const {parkedModel}=await import('../src/vehicle.ts')
  const seen=new Set<number>()
  for(let i=0;i<200;i++){
    const model=parkedModel([0,0,0,0,0,(i*.618)%1,0,i/200])
    assert.ok(model>=0&&model<=7&&model!==6)
    seen.add(model)
  }
  assert.equal(seen.size,7)
  // A row without a variant (street kerbs, courtyards) still picks a model.
  assert.ok(parkedModel([0,0,0,0,0,.5]) >=0)
})

test('Ukraina corner door faces an unobstructed pavement',()=>{
  assert.ok(world.wall(1531.45,773.12,.31))
  for(let d=.6;d<5;d+=.2)assert.ok(!world.wall(1531.45-.675*d,773.12-.738*d,.31))
})

test('Ukraina parking leaves the mapped side door and approach clear',()=>{
  const lot=city.areas.find(a=>a.parking?.id===115537695)!
  const cars=lot.parking!.cars.filter(([x,z])=>world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
  assert.ok(cars.length>0)
  for(const [i,[x,z]] of cars.entries()){
    assert.ok(cars.slice(i+1).every(([u,v])=>Math.hypot(x-u,z-v)>2.65))
  }
  assert.ok(world.wall(1536.44,820.32,.31))
  for(let d=.6;d<8;d+=.2)assert.ok(!world.wall(1536.44-.775*d,820.32-.631*d,.31))
})

// One clear run outside the road ribbon for each public hard-surface polygon
// touching a drivable street in the OSM coverage audit or period imagery.
const lots:[id:number,x:number,z:number,degrees:number][]=[
  [-102808893,-4424.28,3054.19,137],
  [-409852145,-5684.47,3357.06,116.565],
  [-164033390,4140.57,3446.75,143],
  [-60905925,4186.02,2632.4,143],
  [-1350643077,4787.35,3493.48,141],
  [-92370563,9232.36,575.79,56],
  [-162870687,-2639.91,-3852.4,125],[-154151544,-2817.25,-4489.39,125],
  [-474971661,911.02,1044.3,308],[-1643627351,785.14,434.66,129],
  [-475839945,-3142,-2365,270],[-475839948,-3203,-2362,240],
  [17636826,565,1545,217],[87409263,-3181,-1071,90],[155940805,6265,4214,120],[156580015,5734,6140,-16],
  [702722007,-1388,-949.68,150],
  [743421159,-876,-1834,90],[768657792,2625,1634,270],[1232751807,-291,-1229,180],
  [1301404577,5558,5141,30],[1301404599,-210,1614,300],[1367383864,-673,-846,210],
  [1367387253,4659,3976,120],[1367660596,7069,7223,0]
]

test('cars keep road grip across public asphalt and paving beyond the aisle',()=>{
  const slow:number[]=[]
  for(const [id,x,z,degrees] of lots){
    const area=world.city.areas.find(a=>a.parking?.id===id)!
    const car=new Player(world)
    Object.assign(car,{x,z,y:world.ground(x,z),drive:true,speed:5,yaw:degrees*Math.PI/180})
    for(let i=0;i<48;i++){
      const {edge,d}=world.street(car.x,car.z,false,true)
      assert.ok(!edge||d>edge.r.w/2+.4,String(id))
      assert.ok(inArea(car.x,car.z,area)&&car.free(car.x,car.z),String(id))
      car.tick(1/60,0,0,false,false,false)
    }
    if(car.speed<4)slow.push(id)
  }
  assert.deepEqual(slow,[])
})

// The service bridge runs inside the parking polygon. Starting one metre east
// of the grip run must still hit its outside rail, even on the paved surface.
test('a car approaching bridge 763042123 from the parking lot hits the guard',()=>{
  const car=new Player(world)
  Object.assign(car,{x:6266,z:4214,y:world.ground(6266,4214),drive:true,speed:5,yaw:120*Math.PI/180})
  assert.ok(car.free(car.x,car.z))
  for(let i=0;i<48;i++)car.tick(1/60,0,0,false,false,false)
  assert.ok(car.speed<1)
  assert.ok(car.free(car.x,car.z))
})

test('parking grip follows the whole connected polygon across cells and excludes other lots',()=>{
  const expected=new Set(lots.map(([id])=>id))
  const actual=new Set<number>()
  for(const cell of world.cells.values()){
    for(const a of cell.pavedLots??[])actual.add(a.parking!.id)
    for(const a of cell.areas)if(a.parking){
      assert.equal(!!cell.pavedLots?.includes(a),expected.has(a.parking.id),String(a.parking.id))
    }
  }
  assert.deepEqual(actual,expected)
})

test('parked wheel shadows follow the road and refresh after a shove without polling a stationary car',async()=>{
  const {parkedSupport,parkedCurvature,parkedModel}=await import('../src/vehicle.ts')
  const {tracks,markLift}=await import('../src/vehiclePose.ts')
  let reads=0
  const height=(x:number,z:number)=>x*.03-z*.08+x*z*.012
  const support=parkedSupport((x,z)=>{reads++;return height(x,z)})
  // Only ordinary parked cars use this steering and four-contact cache.
  const parked=new Set(Array.from({length:1000},(_,i)=>parkedModel([0,0,0,0,0,0,undefined,i/1000])))
  assert.deepEqual([...parked],[0,1,2,3,4,5,7])
  for(const model of parked){
    const [front,rear,half]=tracks[model]
    const car:import('../src/vehicle.ts').Parked=[1,.017,2,.3,0,.7]
    for(const [x,yaw] of [[1,.29],[1,.75],[2,.75]]){
      car[0]=x
      const start=reads
      const floor=support(car,model,yaw)
      assert.equal(support(car,model,yaw),floor)
      assert.equal(reads-start,4)
      for(const axle of [front,-rear])for(const side of [-1,1]){
        const u=Math.cos(yaw),v=-Math.sin(yaw)
        const y=height(x+u*axle-v*side*half,2+v*axle+u*side*half)
        assert.ok(Math.abs(floor.contact(axle,side)-y-markLift)<1e-8)
      }
    }
    for(let i=0;i<=100;i++){
      const k=parkedCurvature(i/100)
      assert.ok(Math.atan2((front+rear)*Math.abs(k),1-half*Math.abs(k))<.31)
    }
  }
  assert.ok(parkedCurvature(0)<-.1&&parkedCurvature(1)>.1)
  assert.equal(parkedCurvature(.5),0)
})

test('the two college gate leaves meet the fence and keep the service lane clear',()=>{
  const ends=city.details!.filter(d=>d.id.startsWith('osm/w1354160776#'))
  assert.equal(ends.length,2)
  const posts=[ends[0].p.at(-1)!,ends[1].p[0]]
  for(const [x,z] of posts){
    assert.ok(world.wall(x-1.4,z-1.16,.18),'folded gate')
  }
  for(let i=-4;i<=4;i++)assert.ok(!world.wall(1045.68+i*.77,184.5+i*.64,1.1))
})

test('street parking rests on all four hubs even across a slope',async()=>{
  const {inferredCar,parkedPose,parkedModel}=await import('../src/vehicle.ts')
  const {tracks}=await import('../src/vehiclePose.ts')
  const {terrainStep,terrainY}=await import('../src/lawnField.ts')
  const {Matrix4}=await import('three')
  const seen=new Set<number>()
  function check(x:number,z:number,yaw:number,seed:number,h:(x:number,z:number)=>number,ground=h,tolerance=.004){
    let reads=0
    const car=inferredCar((u,v)=>{reads++;return h(u,v)},x,z,yaw,seed)
    assert.equal(reads,4)
    assert.deepEqual([car[0],car[2],car[3],car[5]],[x,z,yaw,seed])
    const model=parkedModel(car),[front,rear,half]=tracks[model]
    seen.add(model)
    const m=parkedPose(new Matrix4(),car).elements
    for(const k of [front,-rear])for(const a of [-half,half]){
      const y=ground(x+m[0]*k+m[8]*a,z+m[2]*k+m[10]*a)
      const diff=m[13]+m[1]*k+m[9]*a-y-.025
      assert.ok(Math.abs(diff)<tolerance,model+' at '+yaw+' misses the terrain by '+diff)
    }
  }
  for(const yaw of [.85,.85+Math.PI,-1.1])for(let n=0;n<100;n++)
    check(4,8,yaw,n/100,(u,v)=>12+.112*u-.08*v)
  assert.deepEqual([...seen].sort(),[0,1,2,3,4,5,7])
  // Sample the same diagonal and Float32 vertices as the rendered ground.
  function pavement(u:number,v:number){
    const x=Math.floor(u/terrainStep)*terrainStep,z=Math.floor(v/terrainStep)*terrainStep
    return terrainY(u-x,v-z,1,i=>Math.fround(world.height(x+i%2*terrainStep,z+Math.floor(i/2)*terrainStep)))
  }
  check(2524.248781,2004.836007,.847507799,.561827783,world.height,pavement,.025)
})

test('MIDA entrance meets the pavement and keeps cars off the four risers',()=>{
  const stair=world.approaches.find(a=>a.buildingId===60908531&&a.steps?.edge===6)!
  const {x,z,u,v,floor}=stair
  assert.ok(Math.hypot(x-1525.52,z-783.87)<.01)
  const point=(d:number):[number,number]=>[x-v*d,z+u*d]
  assert.ok(world.wall(...point(1.6),.8))
  assert.equal(world.ground(...point(.7)),floor)
  for(let d=.6;d<3;d+=.08){
    assert.ok(!world.wall(...point(d),.32))
    assert.ok(Math.abs(world.ground(...point(d))-world.ground(...point(d+.08)))<.17)
  }
})

test('the library lawn stays open and the three parked cars clear the service road and paths',()=>{
  const revised=withPanoramaCorners(city)
  assert.equal(revised.roads,city.roads)
  assert.equal(revised.places,city.places)
  const later=city.buildings.find(b=>b.id===1191309635)!
  assert.ok(!world.city.buildings.some(b=>b.id===later.id))
  assert.ok(inArea(4156,2610,{type:'grass',p:later.p}))
  assert.ok(!world.wall(4156,2610,1.5))
  const lots=world.city.areas.filter(a=>a.parking?.id===-60905925)
  assert.equal(lots.length,1)
  const cars=lots[0].parking!.cars
  assert.equal(cars.length,3)
  for(const [x,z,yaw] of cars){
    const cell=world.near(x,z)
    assert.equal(cell.parked.filter(c=>c.x===x&&c.z===z).length,1)
    for(const t of [-1.5,0,1.5]){
      const p:[number,number]=[x+t*Math.cos(yaw),z-t*Math.sin(yaw)]
      assert.ok(inArea(...p,lots[0]))
      for(const {a,b,r} of cell.edges)assert.ok(distance(p,nearest(...p,a,b))>r.w/2+1,String(r.id))
    }
  }
})
