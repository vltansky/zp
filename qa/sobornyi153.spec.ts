import assert from 'node:assert/strict'
import test from 'node:test'
import * as entrancePlaces from '../src/places/entrances/index.ts'
import {sobornyi153East,sobornyi153Front,zvezdaPit,zvezdaSolids} from '../src/sobornyi153Plan.ts'
import type {Building} from '../src/types.ts'

const east:Building={id:sobornyi153East,type:'apartments',levels:5,number:'153',
  p:[[1100.5,407.14],[1109.3,396.16],[1150.53,429.03],[1123.59,463.04],[1119.05,459.44],[1122.22,455.5],[1116.09,450.62],[1131.28,431.68]]}

test('the Zvezda Vostoka pit sits in the clear wall between the mapped shops',()=>{
  const [ax,az]=east.p[sobornyi153Front],[bx,bz]=east.p[sobornyi153Front+1]
  const w=Math.hypot(bx-ax,bz-az)
  // Vodafone (a 22.3) and Супер Печенюшка (a 36) fronts from OSM along the same wall.
  assert.ok(zvezdaPit.center-zvezdaPit.length/2>22.3+1)
  assert.ok(zvezdaPit.center+zvezdaPit.length/2<36-1)
  const [[lateral,outward,width,depth]]=zvezdaSolids(w)
  assert.ok(Math.abs(lateral+w/2-zvezdaPit.center)<1e-9)
  assert.equal(outward,depth/2)
  assert.equal(width,zvezdaPit.length)
})

test('the pit blocks walking but the wing keeps its generic doors',async()=>{
  const place=Object.values(entrancePlaces).find(p=>p.name==='sobornyi153')
  assert.ok(place)
  // The place also carries the courtyard doors of the main block.
  const approach=new Map(place.approaches??[]).get(sobornyi153East)
  assert.ok(approach)
  const pushed:unknown[][]=[]
  assert.equal(approach(east,(...a)=>pushed.push(a)),false)
  assert.equal(pushed.length,1)
  assert.equal(pushed[0][0],sobornyi153Front)

  const {entrances}=await import('../src/entrances.ts')
  const list=entrances([east],()=>0),blocked=(x:number,z:number)=>list.some(a=>a.blocked(x,z,.3))
  const [ax,az]=east.p[2],[bx,bz]=east.p[1],w=Math.hypot(bx-ax,bz-az),u=[(bx-ax)/w,(bz-az)/w]
  const at=(a:number,d:number)=>[ax+a*u[0]-d*u[1],az+a*u[1]+d*u[0]] as const
  const [px,pz]=at(zvezdaPit.center,zvezdaPit.depth/2)
  assert.ok(blocked(px,pz),'pit centre blocked')
  const [qx,qz]=at(zvezdaPit.center,zvezdaPit.depth+1.2)
  assert.ok(!blocked(qx,qz),'pavement beyond the parapet is open')
})
