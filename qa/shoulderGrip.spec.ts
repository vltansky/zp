import test from 'node:test'
import assert from 'node:assert/strict'
import {World,type Cell,type Edge} from '../src/geography.ts'
import {shoulderGrip} from '../src/shoulderGrip.ts'
import {Player} from '../src/motion.ts'
import type {Road} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'

// Use the mapped segment and level terrain to isolate the tyre response.
// Mocking a constant centre distance would hide errors as the vehicle yaws.
const road=surveyWorld.city.roads.find(r=>r.id===80634191)!
const [a,b]=road.p,len=Math.hypot(b[0]-a[0],b[1]-a[1])
const yaw=Math.atan2(b[0]-a[0],a[1]-b[1]),u=Math.sin(yaw),v=-Math.cos(yaw)
const segment:Edge={r:road,a,b,len,total:len,start:0}
const edge=road.w/2
type Setup={hz?:number;speed?:number;model?:number;wet?:boolean;sport?:boolean;surface?:Partial<Road>;lot?:boolean;junction?:boolean;mapped?:boolean}
function driver(offset:number,{speed=20,model=2,sport=true,surface,lot,junction,mapped}:Setup={}){
  const x=a[0]+u*60-v*offset,z=a[1]+v*60+u*offset
  const edges=[{...segment,r:{...road,...surface}}]
  if(junction)edges.push({...segment,r:{...road,id:0,w:14}})
  const cell={edges,pavedLots:lot?[{type:'parking',p:[[-600,1100],[-300,1100],[-300,1400],[-600,1400]]}]:[]} as Cell
  const world=Object.assign(Object.create(World.prototype),{
    near:mapped?surveyWorld.world.near.bind(surveyWorld.world):()=>cell,
    crossingAt:()=>undefined,ground:()=>0,wall:()=>false,wet:()=>false
  })
  return Object.assign(new Player(world),{x,z,yaw,drive:true,sport,speed,model})
}
function run(offset:number,options:Setup={}){
  const {hz=60,wet=false}=options
  const p=driver(offset,options)
  const {x,z,speed}=p
  for(let n=0;n<hz*6&&p.speed;n++)p.tick(1/hz,-Math.sign(speed),0,false,false,wet)
  assert.equal(p.speed,0)
  return {distance:(p.x-x)*u+(p.z-z)*v,side:(p.z-z)*u-(p.x-x)*v,degrees:(p.yaw-yaw)*180/Math.PI}
}

test('braking on the mapped Dunaiska verge pulls toward asphalt',()=>{
  const center=run(0),right=run(edge,{mapped:true}),grass=run(6)
  assert.ok(right.side<-.1&&right.side>-.65)
  assert.ok(right.distance>center.distance&&right.distance<grass.distance)
})

test('all garage cars respond symmetrically with and without wet grip',()=>{
  for(const model of [0,1,2,3,4,5])for(const wet of [false,true])for(const hz of [30,60,120,144]){
    const left=run(-edge,{model,hz,wet}),right=run(edge,{model,hz,wet})
    assert.ok(Math.abs(left.side+right.side)<1e-6&&Math.abs(left.degrees+right.degrees)<1e-6)
    assert.ok(left.degrees>0&&left.degrees<6)
    assert.ok(left.side>0&&left.side<1.3)
  }
})

test('uniform roads, inferred sidewalks, bridges, overlapping pavement and missions keep calibrated braking',()=>{
  const center=run(0)
  for(const setup of [{lot:true},{junction:true},{sport:false},{surface:{bridge:true}},{surface:{sidewalk:undefined}},
    {surface:{sidewalk:'left' as const}},{surface:{surface:'rock'}}]){
    assert.equal(run(edge,setup).distance,center.distance)
  }
  for(const speed of [-8,3,4])assert.equal(run(edge,{speed}).distance,run(0,{speed}).distance)
  assert.equal(run(6).degrees,0)
})

test('shoulder recovery is bounded across tick rates and at motorway speeds',()=>{
  for(const speed of [12,20,30,40]){
    const rows=[30,60,120,144].map(hz=>run(edge,{speed,hz}))
    assert.ok(Math.max(...rows.map(r=>r.side))-Math.min(...rows.map(r=>r.side))<.1)
    assert.ok(rows.every(r=>r.degrees<0&&r.degrees> -7&&r.side> -1.3))
  }
})

test('only the entering axle loses grip while crossing the shoulder',()=>{
  const fixture={near:()=>({edges:[segment]})} as unknown as World
  const x=a[0]+u*60-v*edge,z=a[1]+v*60+u*edge
  const out=shoulderGrip(fixture,segment,edge,x,z,yaw+Math.PI/2,2,18,true)!
  const back=shoulderGrip(fixture,segment,edge,x,z,yaw-Math.PI/2,2,18,true)!
  assert.deepEqual([out.front,out.rear,out.split],[0,1,0])
  assert.deepEqual([back.front,back.rear,back.split],[1,0,0])
})

test('a damaged engine on a mixed shoulder reduces power without weakening the brakes',()=>{
  for(const offset of [-edge,edge]){
    const healthy=driver(offset),damaged=driver(offset)
    damaged.engineDamage.strike(damaged.model,32)
    for(let n=0;n<30;n++){
      for(const p of [healthy,damaged])p.tick(1/60,-1,0,false,false,false)
      assert.deepEqual([damaged.speed,damaged.yaw],[healthy.speed,healthy.yaw])
    }
    for(const p of [healthy,damaged])p.tick(1/60,1,0,false,false,false)
    assert.ok(damaged.speed<healthy.speed)
  }
})
