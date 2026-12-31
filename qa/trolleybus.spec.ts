import * as T from 'three'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {trolleyModel} from '../src/trolleyModel.ts'
import {Traffic} from '../src/traffic.ts'
import {lanesFor} from '../src/trafficLanes.ts'
import {busOffset} from '../src/busNetwork.ts'
import {wireLateral} from '../src/trolleyContact.ts'
import {contactBack,poleLength,poleTip,trolleyAxles,trolleyDoorSide,trolleyDoors,trolleyLength,trolleyShell,trolleyWidth,wheelRadius,wireHeight} from '../src/trolleybusBody.ts'
import {boardRef} from '../src/busFleet.ts'
import {surveyWith} from './surveyWith.ts'

const read=(k:string)=>JSON.parse(readFileSync('data/'+k+'.json','utf8'))
const {world}=surveyWith('details','signals')
const lines:{id:number;ref:string;ways:number[];stops:number[]}[]=read('trolleybusLines')
const roads=new Map<number,{trolley?:string;p:[number,number][]}>(world.city.roads.map(r=>[r.id,r]))
const length=(p:[number,number][])=>p.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0)

test('every trolleybus route runs under the mapped wire',()=>{
  assert.deepEqual([...new Set(lines.map(l=>l.ref))].sort((a,b)=>+a-+b),['2','3','8','9','11','13','14','17'])
  for(const l of lines){
    const bare=[...new Set(l.ways)].filter(w=>!roads.get(w)!.trolley).reduce((s,w)=>s+length(roads.get(w)!.p),0)
    assert.ok(bare<=100,`route ${l.ref} has ${bare.toFixed(0)} m without wire`)
  }
})

// Five routes have no listed stops in OSM. Their boards once fell back to the
// share-taxi plate (player note #243).
test('every trolleybus shows its route number, never the share-taxi plate',()=>{
  for(const l of lines)assert.equal(boardRef({trolleybus:true,line:{...l,trolleybus:true,roads:new Set(),nodes:new Set()}}),l.ref)
  assert.ok(lines.some(l=>!l.stops.length),'the case without stops is gone from the data')
  assert.equal(boardRef({line:{...lines[0],stops:[],trolleybus:false,roads:new Set(),nodes:new Set()}}),'')
})

for(const model of ['high','dnipro','city','laz','t2'] as const){
  const body=model==='t2'?'T2':model==='laz'?'E183D1':model==='city'?'Bus 103.062':model==='dnipro'?'Dnipro T103':'ZiU-682'
  test(body+' fits the three-door collision frame with the doors on the kerb side',()=>{
    const {shell}=trolleyShell(model)
    shell.computeBoundingBox()
    const b=shell.boundingBox!
    const wide=b.max.z-b.min.z
    assert.ok(wide>=trolleyWidth&&wide<=trolleyWidth+.5,`${wide.toFixed(2)} m across the mirrors`)
    assert.ok(Math.abs(b.max.x-b.min.x-trolleyLength)<.6,'length with mirrors and bumpers')
    if(model==='city')assert.ok(b.max.y>=3&&b.max.y<3.1,'no pole mounts or electric equipment')
    else assert.ok(b.max.y>3.3&&b.max.y<3.45)
    for(const [x,w] of trolleyDoors)assert.ok(Math.abs(x)+w/2<trolleyLength/2)
    assert.ok(trolleyDoorSide>0)
    const tip=poleTip(0)!
    assert.ok(Math.abs(Math.hypot(tip[0]+2.9,tip[1]-3.36)-poleLength)<1e-9)
    assert.equal(tip[1],wireHeight)
    assert.ok(Math.abs(-tip[0]-contactBack)<1e-9)
  })

  // Wall lining and panel seams must stop at the arch, or they cross the wheel.
  test(body+' walls clear the wheel arches',()=>{
    const {shell}=trolleyShell(model),mesh=new T.Mesh(shell,new T.MeshBasicMaterial({side:T.DoubleSide})),ray=new T.Raycaster(),crossed:string[]=[]
    for(const axle of trolleyAxles)for(const side of [-1,1])for(let r=.14;r<.55;r+=.1)for(let i=0;i<=64;i++){
      const a=i*Math.PI/64,x=axle+Math.cos(a)*r,y=wheelRadius+Math.sin(a)*r
      ray.set(new T.Vector3(x,y,side*3),new T.Vector3(0,0,-side))
      const hit=ray.intersectObject(mesh)[0]
      if(hit&&Math.abs(hit.point.z)>.6)crossed.push([x,y,hit.point.z].map(v=>v.toFixed(2)).join(' '))
    }
    // Seams are 6 mm wide and slip between rays, so their corners are checked.
    const at=shell.attributes.position
    for(let i=0;i<at.count;i++){
      const z=Math.abs(at.getZ(i))
      if(z>trolleyWidth/2-.02&&z<trolleyWidth/2+.01)for(const axle of trolleyAxles)if(Math.hypot(at.getX(i)-axle,at.getY(i)-wheelRadius)<.55)crossed.push(`seam ${at.getX(i).toFixed(2)} ${at.getY(i).toFixed(2)}`)
    }
    assert.deepEqual(crossed,[])
  })
}

test('only the documented three-door routes mix their models, including replicated seeds',()=>{
  const models:Record<string,readonly [string,string]>={'3':['dnipro','high'],'8':['t2','high'],'14':['high','laz']}
  for(const ref of ['2','3','8','9','11','13','14','17']){
    const line={...lines[0],ref,trolleybus:true,roads:new Set<number>(),nodes:new Set<number>()}
    for(const seed of [1040182877,1040186692,1040186692+2**32]){
      const service={line,trolleybus:true}
      assert.equal(trolleyModel(service,seed),models[ref]?.[seed%2]??'high')
      assert.equal(trolleyModel(service,seed>>>0),trolleyModel(service,seed))
      assert.equal(trolleyModel({line},seed),'high')
    }
  }
})

// Whole class: every lane of every trolleybus route, every 10 m, at the
// kerb line the bus network drives. The poles must reach the drawn pair.
test('the poles reach the wire along every trolleybus lane',()=>{
  const route=new Set(lines.flatMap(l=>l.ways))
  let samples=0,reached=0
  const misses=new Map<number,number>()
  for(const lane of lanesFor(world.city.roads)){
    if(!route.has(lane.road.id)||!lane.road.trolley)continue
    for(let at=0;at<lane.len;at+=10){
      const side=busOffset(lane,at)
      const x=lane.a[0]+lane.u*at-lane.v*side,z=lane.a[1]+lane.v*at+lane.u*side
      // A body straddling a junction has its shoes on the previous lane.
      if(at<contactBack)continue
      samples++
      const lateral=wireLateral(world,x,z,lane.u,lane.v,contactBack)
      if(lateral!==undefined&&poleTip(lateral))reached++
      else misses.set(lane.road.id,(misses.get(lane.road.id)??0)+1)
    }
  }
  console.log('pole reach',reached,'of',samples)
  assert.ok(samples>3000,`${samples} samples`)
  assert.ok(reached/samples>.97,`${reached}/${samples}; misses by road ${JSON.stringify([...misses].sort((a,b)=>b[1]-a[1]).slice(0,10))}`)
})

test('trolleybuses are dispatched on their routes, stop and keep their own seated crowd',()=>{
  const t=new Traffic(world)
  const trolleyStops=t.buses.starts.filter(s=>t.buses.serves(s,true))
  assert.ok(trolleyStops.length>20,`${trolleyStops.length} dispatch stops`)
  let seen=0,stopped=0
  for(const stop of trolleyStops.slice(0,40)){
    const [x,z]=[stop.lane.a[0]+stop.lane.u*stop.at,stop.lane.a[1]+stop.lane.v*stop.at]
    const p={x:x+30,z:z+30,drive:false,yaw:0}
    t.reset(p)
    for(let i=0;i<300;i++){
      t.frame(p,.1)
      for(const c of t.cars){
        if(!c.service?.trolleybus)continue
        seen++
        assert.ok(c.service.line.roads.has(c.lane.road.id)||c.service.outOfService)
        if(c.service.atStop!==undefined)stopped++
        assert.equal(c.service.onboard,undefined)
      }
    }
  }
  console.log('trolleybus dispatch stops',trolleyStops.length,'frames',seen,'at stops',stopped)
  assert.ok(seen>0&&stopped>0,`${seen} trolleybus frames, ${stopped} at stops`)
})

test('the grid sees both ends of a ZiU across cell boundaries, including another long vehicle',()=>{
  const t=new Traffic(world)
  const stop=t.buses.starts.find(s=>t.buses.serves(s,true))!
  const {lane,at}=stop
  const bus={lane,at,exit:lane.next[0],seed:1,x:-.3,z:0,u:1,v:0,speed:0,cruise:1,
    paint:0,shape:0,metres:0,braking:true,service:t.buses.trolleyDeparture(stop,1,0)}
  // Its centre is in the previous 24 m cell. A pedestrian is about six
  // metres from the centre but within a hand's breadth of the bumper.
  for(const u of [-1,1]){
    t.cars=[{...bus,u}]
    assert.ok(t.obstacle(5.75,0,.2))
    assert.ok(!t.obstacle(5.85,0,.2))
  }
  const follower={...bus,seed:2,x:11.6,u:-1}
  t.cars=[bus,follower]
  assert.ok(!t.obstacle(follower.x-4.67,0,1.25,follower))
  // One 20 cm step brings the two noses together. Check normal motion
  // and a body sliding after an impact against the same grid state.
  assert.equal(t['bumps'](follower,11.4,0,-1,0),bus)
  assert.equal(t['touching'](follower,11.4,0,-1,0),bus)
})
test('summer bus numbers exclude later municipal services without hiding electric routes',()=>{
  for(const ref of ['17','18','29','46']){
    const line={...lines[0],ref,stops:[1],trolleybus:false,roads:new Set<number>(),nodes:new Set<number>()}
    assert.equal(boardRef({line}),ref==='46'?ref:'')
    assert.equal(boardRef({line,trolley:true}),ref)
    assert.equal(boardRef({line,trolleybus:true}),ref)
  }
})
