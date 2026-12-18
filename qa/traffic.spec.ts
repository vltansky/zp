import {Matrix4,Vector3} from 'three'
import {trafficCarPose} from '../src/vehiclePose.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City,Road} from '../src/types.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import {Traffic} from '../src/traffic.ts'
import {Player} from '../src/motion.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const graph=lanesFor(city.roads)
test('directions follow imported way order, keep to the right and have a continuous exit',()=>{
  assert.ok(new Set(graph.map(l=>l.road)).size>600)
  for(const lane of graph){
    const {road,a,b,next}=lane
    assert.ok(next.length)
    for(const other of next){
      assert.deepEqual(b,other.a)
      assert.notDeepEqual(a,other.b)
    }
    if(road.oneway)assert.ok(road.p.indexOf(a)<road.p.indexOf(b))
    else assert.ok(lane.offset>0&&lane.offset+.95<=road.w/2)
    assert.ok(!['tram','rail','service','footway','pedestrian'].includes(road.type))
  }
  assert.ok(graph.some(l=>l.road.id===31960621))
  assert.ok(graph.some(l=>l.road.name==='Соборний проспект'))
})
test('a spur has no magic U-turn and a one-way square only carries clockwise traffic',()=>{
  const roads:Road[]=[
    {id:1,p:[[0,0],[80,0],[80,80],[0,80],[0,0]],w:3.5,oneway:true,type:'secondary'},
    {id:2,p:[[80,0],[180,0]],w:6,type:'secondary'}
  ]
  const lanes=lanesFor(roads)
  assert.equal(lanes.length,4)
  assert.ok(lanes.every(l=>l.road.id===1&&l.offset===0))
})

test('arrival keeps the player clear, a car brakes for a pedestrian then resumes and resets on teleport',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.place(city.places[0])
  t.reset(p)
  assert.ok(t.cars.length>2)
  assert.equal(t.obstacle(p.x,p.z,1),false)
  const car=t.cars.find(a=>a.lane.len-a.at>32)!
  assert.ok(car)
  t.cars=[car]
  p.x=car.x+car.u*21;p.z=car.z+car.v*21
  const gap=()=>Math.hypot(p.x-car.x,p.z-car.z)
  for(let i=0;i<125;i++){
    t.frame(p,.04)
    assert.ok(gap()>2.45)
  }
  assert.ok(car.speed<.2&&gap()<7)
  assert.equal(t.obstacle(car.x,car.z,.33),true)
  p.x+=car.v*9;p.z-=car.u*9
  for(let i=0;i<55;i++)t.frame(p,.04)
  assert.ok(car.speed>1)
  p.place(city.places.find(a=>a.id==='station')!)
  t.reset(p)
  assert.ok(t.cars.length&&t.cars.every(c=>Math.hypot(p.x-c.x,p.z-c.z)<330))
})

test('turns at Pryvokzalna join the receiving lane without jamming oncoming cars',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.place(city.places.find(a=>a.id==='station')!)
  t.reset(p)
  const stopped=new Map<number,number>()
  for(let i=0;i<800;i++){
    t.frame(p,.04)
    for(const c of t.cars){
      if(Math.hypot(c.x-5576.27,c.z-6256.07)>25)continue
      const ticks=c.speed<.1?(stopped.get(c.seed)??0)+1:0
      stopped.set(c.seed,ticks)
      assert.ok(ticks<220,'station queue has not moved for nearly nine seconds')
    }
  }
  assert.ok(stopped.size>=3)
})

test('traffic wheel angles follow accepted turns and freeze when blocked',()=>{
  const p=new Player(world),t=new Traffic(world)
  p.place(city.places.find(a=>a.id==='station')!)
  t.reset(p)
  const signs=new Set<number>()
  let stopped=0
  for(let i=0;i<200;i++){
    const previous=new Map(t.cars.filter(c=>!c.service).map(c=>[c,{...c}]))
    t.frame(p,.04)
    for(const [car,old] of previous){
      const distance=Math.hypot(car.x-old.x,car.z-old.z)
      if(!distance){
        assert.equal(car.metres,old.metres)
        assert.equal(car.curvature,old.curvature)
        assert.equal(car.sweep,old.sweep)
        stopped++
        continue
      }
      const turn=Math.atan2(old.u*car.v-old.v*car.u,old.u*car.u+old.v*car.v)
      if(Math.abs(turn)<.001)continue
      signs.add(Math.sign(turn))
      assert.ok(Math.abs(car.curvature!*distance-turn)<1e-8)
      assert.ok(Math.abs(car.sweep!-(old.sweep??0)-turn)<1e-8)
    }
  }
  assert.equal(signs.size,2)
  assert.ok(stopped>0)
})

test('ZAZ wheels follow the grade break on way 799673467',()=>{
  const lane=graph.find(l=>l.road.id===799673467&&Math.abs((l.a[0]+l.b[0])/2-l.v*l.offset+3612.066)<.01)!
  const {a,b,u,v,offset}=lane
  const x=(a[0]+b[0])/2-v*offset,z=(a[1]+b[1])/2+u*offset
  const pose=trafficCarPose(new Matrix4(),world,{x,z,u,v},7)
  for(const axle of [1.1625,-.9975])for(const side of [-.614,.614]){
    const p=new Vector3(axle,0,side).applyMatrix4(pose)
    assert.ok(Math.abs(p.y-world.ground(p.x,p.z))<.022)
  }
})
