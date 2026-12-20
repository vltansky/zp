import {Traffic} from '../src/traffic.ts'
import {busOffset} from '../src/busNetwork.ts'
import {opening,stance} from '../src/boarding.ts'
import {boardingPoint,exitPath} from '../src/platformAccess.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest,isDrive,isRail} from '../src/geography.ts'
import {footPaths} from '../src/footPaths.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import type {City,Point} from '../src/types.ts'

const load=(s:string)=>JSON.parse(readFileSync('data/'+s+'.json','utf8'))
const city:City={...load('city'),details:load('details'),signals:load('signals'),trees:load('trees')}
const world=new World(city)
const stops=[...world.cells.values()].flatMap(c=>c.details).filter(s=>s.kind==='bus_stop')
const clear=(p:Point)=>!world.wall(...p,.35)&&!world.wet(...p)&&world.near(...p).edges.every(e=>
  e.r.bridge||!(isDrive(e.r)||isRail(e.r))||distance(p,nearest(...p,e.a,e.b))>=e.r.w/2+.58)

test('both bends at Pivkolo keep the short painted sidewalk sections connected on the same bank',()=>{
  for(const id of [3460182862,3460182869]){
    const s=stops.find(s=>s.id==='stop/'+id)!
    const p=s.p[0]
    const links=footPaths(world,p,30).filter(e=>e.source==='verge'&&e.total>=9&&distance(p,nearest(...p,e.a,e.b))<1.5)
    assert.ok(links.length,'missing pavement at '+id)
    const chain=links[0].chain!
    assert.ok(chain.length>1)
    for(const [i,e] of chain.entries()){
      if(i)assert.deepEqual(chain[i-1].b,e.a)
      for(const pt of [e.a,e.b]){
        const road=world.street(...pt,false,true)
        assert.ok(road.d>=(road.edge!.r.w/2+.58)-.001)
      }
    }
  }
})

test('both passengers at Vernadskoho join the footway without walking back through the queue',()=>{
  const observer={x:3789.49,z:2201.53,yaw:0,drive:false}
  for(const early of [false,true]){
    const flow=new FootTraffic(world)
    flow.reset(observer)
    const pair=flow.people.filter(w=>w.stop===6876205186)
    assert.equal(pair.length,2)
    if(early)pair.find(w=>w.seed===2450326612)!.waiting=.025
    for(let i=0;i<48*28;i++){
      flow.frame(observer,1/48)
      const [a,b]=pair
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=.83-1e-6)
      for(const w of pair)if(w.edge.access)assert.equal(w.sign,1,'returned to platform '+w.seed)
    }
    for(const w of pair)assert.ok(!w.edge.access,'never joined pavement '+w.seed)
  }
})

test('the whole platform exit clears poles, seats, walls and traffic at walking resolution',()=>{
  const flow=new FootTraffic(world)
  const collisions=new Set<string>()
  for(const s of stops){
    const [x,z]=s.p[0],angle=s.angle!
    flow.reset({x:x+17*Math.cos(angle),z:z+17*Math.sin(angle),yaw:angle,drive:false})
    for(const w of flow.people){
      if('stop/'+w.stop!==s.id)continue
      for(let e=w.edge;e.access;e=e.access.edge){
        const n=Math.ceil(e.len/.025)
        for(let j=0;j<=n;j++){
          const t=j/n
          if(!clear([e.a[0]+(e.b[0]-e.a[0])*t,e.a[1]+(e.b[1]-e.a[1])*t])){
            collisions.add(s.id)
            break
          }
        }
      }
    }
  }
  assert.deepEqual([...collisions],[])
})

test('a passenger can leave each recovered stop on foot without crossing active lanes or walls',()=>{
  const flow=new FootTraffic(world)
  const missed:number[]=[]
  for(const id of [3460182862,3460182869,7447218147,1026377279,3911331312,9797886538,1735563354,6876237588]){
    const s=stops.find(s=>s.id==='stop/'+id)!
    const [a,b]=s.p[0],u=Math.cos(s.angle!),v=Math.sin(s.angle!)
    const observer={x:a+u*17,z:b+v*17,yaw:s.angle!,drive:false}
    flow.reset(observer)
    const walkers=flow.people.filter(w=>w.stop===id)
    if(!walkers.length){missed.push(id);continue}
    // Isolate reachability from the stochastic arrival of other people.
    for(const w of walkers){
      flow.people=[w]
      w.waiting=.01
      for(let i=0;i<130&&w.metres<3;i++){
        const p:Point=[w.x,w.z]
        flow.frame(observer,.04)
        assert.ok(clear([w.x,w.z]),'unsafe location '+id)
        assert.ok(distance(p,[w.x,w.z])<.07)
      }
      assert.ok(w.metres>=2.49,'trapped at '+id+' after '+w.metres)
    }
  }
  assert.deepEqual(missed,[])
})

test('minibus exits connect the doorstep to public paths across the network',()=>{
  const network=new Traffic(world).buses
  const missed:number[]=[]
  for(const {id,lane,at} of network.served.values()){
    const stop=boardingPoint(world,stops.find(s=>s.id==='stop/'+id)!)
    const {a,u,v}=lane,d=at+opening(false),side=busOffset(lane,at)+stance(false)
    const door:Point=[a[0]+d*u-side*v,a[1]+d*v+side*u]
    const paths=footPaths(world,door,18)
    const free=(x:number,z:number)=>!world.wall(x,z,.31)&&!world.wet(x,z)
    const step=exitPath(world,stop,paths,door,lane,free,(x,z)=>clear([x,z]),1)
    if(!step){missed.push(id);continue}
    assert.deepEqual(step.edge.a,door)
    assert.ok(step.edge.fromDoor&&step.edge.access)
    let edge=step.edge
    while(edge.access){
      assert.ok(clear(edge.b),String(id))
      edge=edge.access.edge
    }
    assert.ok(paths.includes(edge))
    assert.equal(exitPath(world,stop,paths,door,lane,()=>false,()=>true,1),undefined)
  }
  assert.ok(network.served.size>=109)
  assert.deepEqual(missed,[],'missing safe landing')
})
