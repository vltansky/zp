import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {publicPath} from '../src/footPaths.ts'
import {World} from '../src/geography.ts'
import {FootTraffic,pedestrianLimit} from '../src/footTraffic.ts'
import type {City} from '../src/types.ts'

const load=(s:string)=>JSON.parse(readFileSync('data/'+s+'.json','utf8'))
const city:City={...load('city'),details:load('details'),signals:load('signals'),trees:load('trees')}
const world=new World(city)
const p={x:34,z:-164,yaw:5.385,drive:true}
test('mapped pedestrian routes skip crossings, stairs, tracks and vehicle lanes',()=>{
  const paths=city.roads.filter(publicPath)
  assert.ok(paths.length>1800)
  for(const r of paths){
    assert.ok(['footway','pedestrian','path'].includes(r.type))
    assert.ok(!r.bridge&&r.footway!=='crossing')
  }
})
test('a camera jump reseeds a bounded, repeatable population with clear arrivals',()=>{
  const flow=new FootTraffic(world)
  const keys=()=>flow.people.map(w=>[w.seed,w.x,w.z,w.phase])
  flow.reset(p)
  const home=keys()
  assert.ok(home.length>=2)
  flow.reset({...p,x:5670,z:6089})
  assert.ok(flow.people.every(w=>Math.hypot(w.x-p.x,w.z-p.z)>1000))
  flow.reset(p)
  assert.deepEqual(keys(),home)
  assert.equal(new Set(home.map(v=>v[0])).size,home.length)
  assert.ok(flow.people.every(w=>Math.hypot(w.x-p.x,w.z-p.z)>6))
})
test('foot traffic keeps to connected paths and clear ground in each neighborhood',()=>{
  const flow=new FootTraffic(world)
  let busy=0
  for(const place of city.places){
    const observer={...p,x:place.p[0],z:place.p[1]}
    flow.reset(observer)
    const paths=new Map(flow.people.map(w=>[w.seed,w]))
    for(let i=0;i<260;i++){
      const prev=new Map(flow.people.map(w=>[w.seed,[w.x,w.z]]))
      flow.frame(observer,.08)
      assert.ok(flow.people.length<=pedestrianLimit)
      for(const w of flow.people){
        const before=prev.get(w.seed)
        if(before)assert.ok(Math.hypot(w.x-before[0],w.z-before[1])<=.15)
        assert.ok(!world.wall(w.x,w.z,.29)&&!world.wet(w.x,w.z))
        assert.ok(!flow.people.some(o=>o!==w&&Math.hypot(w.x-o.x,w.z-o.z)<.56))
      }
    }
    if([...paths.values()].some(w=>w.metres>8))busy++
  }
  assert.ok(busy>=9,'moving pedestrians in '+busy+' destinations')
})

test('hand-painted paths and paved shoulders participate without changing the OSM road graph',()=>{
  const roads=world.city.roads.length
  const f=new FootTraffic(world)
  f.reset(p)
  assert.ok(f.people.some(w=>w.edge.source==='courtyard'))
  assert.ok(f.people.some(w=>w.edge.source==='block'&&w.edge.r.w===1.56))
  const observers=city.places.map(v=>({...p,x:v.p[0],z:v.p[1]}))
  assert.ok(observers.some(o=>{f.reset(o);return f.people.some(w=>w.edge.source==='verge')}))
  assert.equal(world.city.roads.length,roads)
})

test('waiting passengers linger on a connected pavement and resume walking without jumping',()=>{
  const flow=new FootTraffic(world)
  const observer={...p,x:-486.11253,z:-832.19822,drive:false}
  flow.reset(observer)
  const waiting=flow.people.find(w=>Math.hypot(w.x+511.8,w.z+840.27)<9&&w.speed===0)
  assert.ok(waiting)
  for(let i=0;i<70;i++)flow.frame(observer,.04)
  assert.equal(waiting.metres,0)
  for(let i=0;i<600;i++)flow.frame(observer,.04)
  assert.ok(waiting.metres>1)
})

test('waiting pedestrians advance independent idle clocks without sliding or spending walking distance',()=>{
  const flow=new FootTraffic(world)
  const observer={...p,x:-486.11253,z:-832.19822,drive:false}
  flow.reset(observer)
  const waiting=flow.people.filter(w=>w.waiting)
  assert.ok(waiting.length>1)
  const initial=waiting.map(({x,z,phase,rest})=>({x,z,phase,rest}))
  assert.ok(new Set(initial.map(w=>w.rest)).size>1)
  for(let i=0;i<55;i++)flow.frame(observer,.04)
  for(const [i,w] of waiting.entries()){
    assert.deepEqual([w.x,w.z,w.phase],[initial[i].x,initial[i].z,initial[i].phase])
    assert.ok(Math.abs(w.rest-initial[i].rest)>.1)
    assert.ok(w.rest>=0&&w.rest<1)
  }
  flow.reset(observer)
  assert.deepEqual(flow.people.filter(w=>w.waiting).map(w=>w.rest),initial.map(w=>w.rest))
})
