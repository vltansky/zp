import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {civicFront, collegeBays, stationPiers} from '../src/campus.ts'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
test('dedicated frontages replace only the public elevation and not the tracks',()=>{
 const building=(id:number)=>city.buildings.find(q=>q.id===id)!
 for(const [id,edges] of [[156580012,[17,18,19,20,21,22,23,24,25]],[5674898,[7,9,11]]] as const){
   const b=building(id)
   assert.deepEqual(b.p.flatMap((_,i)=>civicFront(id,i)?[i]:[]),edges)
 }
 assert.equal(civicFront(5674899,9),false)
})
test('portico columns match collision hulls and college entry gaps remain usable',()=>{
 for(const a of world.approaches){
   if(![5674898,156580012].includes(a.buildingId)||a.buildingId===156580012&&a.steps)continue
   const pier=a.buildingId===5674898?collegeBays(26.06):stationPiers(9.54)
   const center=a.buildingId===5674898?13.03:4.77
   const blocked=(u:number)=>a.blocked(a.x+(u-center)*a.u-a.v*2.22,a.z+(u-center)*a.v+a.u*2.22,.32)
   assert.equal(pier.length,a.buildingId===5674898?6:3)
   assert.ok(pier.every(blocked))
   if(a.buildingId===5674898)assert.ok(pier.slice(1).every((x,i)=>!blocked((x+pier[i])/2)))
 }
})
test('station side platforms stop a walker at the railing without spilling onto the forecourt',()=>{
 const wings=world.approaches.filter(a=>a.buildingId===156580012&&!a.steps)
 assert.equal(wings.length,2)
 for(const a of wings){
   for(const k of [-2.14,2.14]){
     const blocked=(d:number)=>a.blocked(a.x+k*a.u-a.v*d,a.z+k*a.v+a.u*d,.32)
     assert.ok(blocked(2.89))
     assert.ok(!blocked(3.46))
   }
 }
})

test('institute railing follows the photographed left wing and stops before the stair',()=>{
 const a=world.approaches.find(r=>r.buildingId===475839945)!
 const hit=(u:number,d:number)=>a.blocked(a.x+a.u*u-a.v*d,a.z+a.v*u+a.u*d,.29)
 for(const u of [-37,-27,-20,-11]){
   assert.ok(hit(u,-7.91))
   assert.ok(!hit(u,-7.16))
 }
 assert.ok(!hit(-9.5,-7.91))
 assert.ok(!hit(0,3.5))
})

test('the institute court has a paved forecourt and one closed loop, with every bench on its edge (#195)',async()=>{
  const {institutePaving,courtPoint}=await import('../src/institutePlan.ts')
  const {instituteSeats}=await import('../src/instituteCourt.ts')
  const paved=([x,z]:[number,number])=>institutePaving.some(([u,v,w,h,angle])=>{
    const c=Math.cos(angle),s=Math.sin(angle)
    return Math.abs((x-u)*c+(z-v)*s)<=w/2&&Math.abs((z-v)*c-(x-u)*s)<=h/2
  })
  for(let u=-28.5;u<=8;u+=.25)assert.ok(paved(courtPoint(u,6.5)),'cross walk '+u)
  for(let d=6.5;d<=21;d+=.25)assert.ok(paved(courtPoint(-28.5,d))&&paved(courtPoint(0,d)),'loop '+d)
  for(let u=-28.5;u<=0;u+=.25)assert.ok(paved(courtPoint(u,21)),'walk by the fence '+u)
  // The photographed lawn is unbroken.
  for(let u=-27;u<-6;u+=.5)assert.ok(!paved(courtPoint(u,14)),'lawn '+u)
  for(const [x,z,a] of instituteSeats){
    const step=(d:number):[number,number]=>[x+Math.sin(a)*d,z+Math.cos(a)*d]
    assert.ok(paved(step(.3))&&paved(step(1.5)),'the seat faces a walk')
    assert.ok(!paved(step(-1)),'the back is to the lawn')
  }
})

test('the twin student residences have one stair each, safe landings and solid side walls',()=>{
  for(const id of [163557381,163557382]){
    const approaches=world.approaches.filter(a=>a.buildingId===id)
    assert.equal(approaches.length,1)
    const a=approaches[0]
    const pt=(u:number,d:number):[number,number]=>[a.x+u*a.u-d*a.v,a.z+u*a.v+d*a.u]
    assert.ok(world.wall(...pt(2.76,1),.32))
    assert.ok(world.wall(...pt(-2.76,1),.32))
    assert.ok(!world.wall(...pt(0,1),.32))
    assert.ok(world.wall(...pt(3.65,5.62),.32))
    assert.ok(!world.wall(...pt(0,5.62),.32))
    assert.ok(a.paved(...pt(0,5.62)))
    assert.ok(a.paved(...pt(0,2)))
    assert.ok(!a.paved(...pt(12,4)))
    assert.ok(world.wall(...pt(0,1),.92))
    assert.ok(world.wall(...pt(0,.34),.32))
    const grades=Array.from({length:91},(_,i)=>world.ground(...pt(0,5.5-i*.05)))
    assert.ok(Math.abs(grades.at(-1)!-a.floor)<.002)
    assert.ok(Math.max(...grades.slice(1).map((h,i)=>h-grades[i]))<.17)
    assert.ok(grades.at(-1)!-grades[0]>.83)
  }
})

test('college forecourt planters stay solid without blocking the portico axis or the rear drive',()=>{
  const a=world.approaches.find(r=>r.buildingId===5674898)!
  const blocked=(x:number,z:number,r:number)=>world.wall(x,z,r,undefined,true)
  for(const [x,z] of [[934.6,176.3],[947.7,188],[967.6,205.45],[989.7,216.3]]){
    assert.ok(blocked(x,z,.32),`missing raised planter at ${x},${z}`)
  }
  for(let d=3.7;d<=24;d+=.25)assert.ok(!blocked(a.x-a.v*d,a.z+a.u*d,.32))
  const road=city.roads.find(r=>r.id===1354160778)!
  for(const [i,p] of road.p.entries()){
    if(i===0)continue
    const q=road.p[i-1],len=Math.hypot(p[0]-q[0],p[1]-q[1])
    for(let d=0;d<len;d+=.5){
      const x=q[0]+(p[0]-q[0])*d/len,z=q[1]+(p[1]-q[1])*d/len
      assert.ok(!blocked(x,z,.93),`rear drive blocked at ${x},${z}`)
    }
  }
})
