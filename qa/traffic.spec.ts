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
