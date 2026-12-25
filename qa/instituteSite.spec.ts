import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {inside,World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import * as plan from '../src/institutePlan.ts'
import {civicLabels} from '../src/schoolSites.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const campus=city.campuses!.find(c=>c.id==='w996855988')!
const place=city.places.find(p=>p.id==='zieit')!
const building=city.buildings.find(b=>b.id===place.way)!
const entry=world.approaches.find(a=>a.buildingId===building.id)!

test('the 16-Б building and its arrival belong to the mapped college campus',()=>{
  const east=(lon:number)=>(lon-35.11)*74800
  const south=(lat:number)=>(47.85-lat)*111180
  // Independent anchors from the OSM address and campus ways.
  assert.ok(building.p.some(([x,z])=>Math.hypot(x-east(35.0677452),z-south(47.8717426))<.02))
  assert.ok(building.p.every(p=>inside(...p,campus.p)))
  assert.ok(inside(...place.p,campus.p),'arrival is outside the college grounds')
  assert.ok(!world.wall(...place.p,.32),'arrival intersects a solid object')
})

test('the portico faces the southeast court along the arrival sightline',()=>{
  assert.ok(entry.u>.8&&entry.v<-.58,'portico faces the wrong side of the building')
  assert.ok(Math.hypot(place.target![0]-entry.x,place.target![1]-entry.z)<.35)
  const approach=(d:number):Point=>[entry.x-entry.v*d,entry.z+entry.u*d]
  for(let d=1;d<20;d+=.25){
    const p=approach(d)
    assert.ok(inside(...p,campus.p))
    assert.ok(!world.wall(...p,.32),'central approach is blocked at '+d)
  }
})

test('mapped educational landmarks arrive within their matched campuses',()=>{
  const sites=city.campuses!.filter(c=>['school','college','university'].includes(c.type))
  const buildings=new Map(city.buildings.map(b=>[b.id,b]))
  for(const destination of city.places){
    const outline=buildings.get(destination.way!)?.p
    if(!outline)continue
    const matches=sites.filter(site=>outline.filter(point=>inside(...point,site.p)).length>=outline.length/2)
    if(matches.length)assert.ok(matches.some(site=>inside(...destination.p,site.p)),destination.id)
  }
})

test('the institute label resolves to 16-Б inside its campus',()=>{
  const label=civicLabels(city).find(([,name])=>name===place.name)
  assert.equal(building.number,'16-Б')
  assert.ok(label&&inside(...label[0],campus.p))
})

test('parking in the period aerial is connected to Kyiashka and kept outside the pedestrian court',()=>{
  const apron=world.city.areas.find(a=>a.id===-475839945)
  assert.ok(apron?.parking,'the southeast parking apron is missing')
  assert.equal(apron.parking.surface,'asphalt')
  for(const [x,z] of [[-3168,-2345],[-3151,-2351],[-3140,-2361],[-3142,-2370]]){
    assert.ok(inside(x,z,apron.p),'the turning aisle leaves the apron')
    assert.ok(world.near(x,z).pavedLots?.includes(apron),'the apron does not provide road grip')
    assert.ok(!world.wall(x,z,1.2),'the turning aisle is obstructed')
  }
  assert.ok(!inside(...place.p,apron.p),'the pedestrian arrival overlaps parking')
  assert.ok(apron.parking.cars.every(([x,z])=>!inside(x,z,campus.p)))
})

// Follow the mapped street and a continuous forward loop between the parked rows.
const route:Point[]=[
 [-3201,-2273.2],[-3192,-2271.9],[-3185,-2271.4],[-3181,-2272.4],[-3178.2,-2277],
 [-3177,-2285],[-3175,-2301],[-3172,-2323],[-3170.6,-2336.5],[-3169.6,-2341],
 [-3166.5,-2345.5],[-3159,-2348],[-3152,-2349.6],[-3145,-2353.2],[-3139,-2358.5],
 [-3137.5,-2364.1],[-3140.5,-2369.6],[-3147,-2371.2],[-3152.1,-2367.9],
 [-3153.8,-2362.1],[-3153.6,-2357],[-3156.2,-2352.7],[-3163,-2349.7],
 [-3168.6,-2347],[-3171.1,-2342],[-3171.8,-2336],[-3173.7,-2318],[-3176.3,-2300],
 [-3178.1,-2284],[-3179.7,-2275.7],[-3183.5,-2271.9],[-3190.2,-2271.6],[-3201,-2273.2]
]

test('Tavria turns around in the lot and returns to Kyiashka under vehicle physics',()=>{
  const p=new Player(world)
  const [x,z]=route[0]
  Object.assign(p,{x,z,yaw:Math.atan2(9,-1.3),y:world.height(x,z),drive:true})
  const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
  let metres=0
  for(const [tx,tz] of route.slice(1)){
   let ticks=0
   for(;Math.hypot(tx-p.x,tz-p.z)>.68&&ticks<500;ticks++){
    const angle=wrap(Math.atan2(tx-p.x,p.z-tz)-p.yaw)
    const steer=Math.max(-1,Math.min(1,angle*1.35))
    const prior=[p.x,p.z]
    const target=2.9-Math.min(Math.abs(angle),1.3)*1.03
    p.tick(1/60,Math.min(1,Math.max(0,(target-p.speed)*.8)),steer,false,p.speed>target+.34,false)
    metres+=Math.hypot(p.x-prior[0],p.z-prior[1])
   }
   assert.ok(ticks<500,`car could not reach ${tx}, ${tz} from ${p.x}, ${p.z}`)
  }
  assert.ok(metres>275&&metres<290)
  assert.ok(Math.hypot(x-p.x,z-p.z)<.7)
})

test('the 2016 fence closes the court and leaves its gate and side gate open',()=>{
  const {courtPoint,fenceDepth,frontPosts,gateHalf}=plan
  const hit=(u:number)=>[-.6,-.3,0,.3,.6].some(d=>world.wall(...courtPoint(u,fenceDepth+d),.32))
  for(let u=-gateHalf+.9;u<=gateHalf-.9;u+=.3)assert.ok(!hit(u),'the main gate is blocked at '+u)
  const spans=frontPosts.slice(1).map((u,i)=>[frontPosts[i],u]).filter(([,u])=>u!==gateHalf)
  assert.ok(spans.length>4)
  for(const [a,b] of spans)assert.ok(hit((a+b)/2),'the fence is open between '+a+' and '+b)
  for(let d=20;d<30;d+=.25)assert.ok(!world.wall(...courtPoint(0,d),.32),'the walk to the lot is blocked at '+d)
})
