import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {bustle} from '../src/bustle.ts'
import {bazaars} from '../src/bazaarGrounds.ts'
import {curbTrade} from '../src/curbPlan.ts'
import {FootTraffic,pedestrianLimit} from '../src/footTraffic.ts'
import type {Point} from '../src/types.ts'

const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const crowd=([x,z]:Point)=>{
  const f=new FootTraffic(world)
  f.reset({x,z,drive:false,yaw:0})
  return f.people.length
}
const place=(id:string)=>world.city.places.find(p=>p.id===id)!.p

test('the middle of the avenue is full of people and quiet streets are not',()=>{
  for(const id of ['april','bulvar','city-hall','festival'])assert.ok(crowd(place(id))>pedestrianLimit*.75,id+' is empty')
  const streets=world.city.roads.filter(r=>r.type==='residential'&&r.name&&r.p.length>2).map(r=>r.p[1]).filter(([x,z])=>bustle(world,x,z)===0)
  const counts=streets.filter((_,i)=>i%Math.ceil(streets.length/60)===0).map(crowd).sort((a,b)=>a-b)
  const at=(q:number)=>counts[Math.floor(counts.length*q)]
  console.log('quiet streets',streets.length,'people: median',at(.5),'nine in ten under',at(.9))
  assert.ok(at(.5)>=3&&at(.5)<=12,'median '+at(.5));assert.ok(at(.9)<=20,'crowded '+at(.9))
})
test('sellers keep to the markets and the avenue',()=>{
  const {stalls}=[...world.cells.values()].map(c=>curbTrade(world,c)).reduce((a,b)=>({stalls:[...a.stalls,...b.stalls],posts:[]}))
  for(const s of stalls)assert.ok(bustle(world,s.x,s.z)>0,'a seller at '+s.x.toFixed(0)+','+s.z.toFixed(0))
  for(const {gate} of bazaars)if(gate)assert.ok(bustle(world,...gate.at)>.8)
})
