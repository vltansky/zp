import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {inArea} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'
import {avenue151Id,bayHalf,boulevardRoofs,insetRing,portico151,shevchenka24Id,towerCorners} from '../src/shevchenkoPlan.ts'
import {courtArches,indexCourtArches} from '../src/courtyardArchPlan.ts'
import {farAlley} from '../src/boulevard.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const byId=new Map(city.buildings.map(b=>[b.id,b]))
const clockwise=(p:Point[])=>T.ShapeUtils.isClockWise(p.map(([x,z])=>new T.Vector2(x,z)))?p:p.slice().reverse()

test('every boulevard house receives a hipped roof whose ridge stays inside the footprint',()=>{
  for(const id of boulevardRoofs){
    const b=byId.get(id)
    assert.ok(b,String(id))
    const ring=clockwise(b.p)
    let ridge:Point[]|undefined
    for(let d=5.4;d>1.6&&!(ridge=insetRing(ring,d));d*=.8);
    assert.ok(ridge,`${id} has no valid hip inset`)
    for(const [x,z] of ridge)assert.ok(inArea(x,z,{type:'building',p:b.p}),`${id} ridge ${x},${z}`)
    // The eave line projects outwards on every edge.
    const eave=insetRing(ring,-.42)!
    for(const [x,z] of eave)assert.ok(!inArea(x,z,{type:'building',p:b.p}),`${id} eave ${x},${z}`)
  }
})

test('the far alley paving stays between the two carriageways and covers both mapped footways',()=>{
  const lanes=city.roads.filter(r=>r.id===36771914||r.id===164433941)
  const gap=(x:number,z:number,p:Point[])=>Math.min(...p.slice(1).map((b,i)=>{
    const a=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)
  }))
  for(let i=0;i<4;i++){
    const [ax,az]=farAlley[i],[bx,bz]=farAlley[(i+1)%4]
    for(let t=0;t<=1;t+=.05)for(const r of lanes)assert.ok(gap(ax+(bx-ax)*t,az+(bz-az)*t,r.p)>r.w/2+2,`${r.id} at edge ${i}`)
  }
  for(const id of [804240739,804240758,89948274]){
    const r=city.roads.find(o=>o.id===id)!
    assert.ok(r.p.some(([x,z])=>inArea(x,z,{type:'pedestrian',p:farAlley})),String(id))
  }
  for(const a of city.areas)if(a.type==='water'||a.parking)for(const [x,z] of a.p)assert.ok(!inArea(x,z,{type:'pedestrian',p:farAlley}))
})

test('the tower of Shevchenka 24 sits on the boulevard front of its footprint',()=>{
  const b=byId.get(shevchenka24Id)!
  const c=towerCorners(b.p)
  // Back corners are inside the house; front corners stand just proud.
  for(const [x,z] of c.slice(2))assert.ok(inArea(x,z,{type:'building',p:b.p}))
  for(const [x,z] of c.slice(0,2))assert.ok(!inArea(x,z,{type:'building',p:b.p}))
  const side=Math.hypot(c[1][0]-c[0][0],c[1][1]-c[0][1])
  assert.ok(Math.abs(side-8.4)<1e-6)
})

test('the exedra bay of Sobornyi 151 is centred on the surveyed passage with room on both sides',()=>{
  indexCourtArches(city)
  const b=byId.get(avenue151Id)!
  const arch=courtArches.get(b)
  assert.ok(arch)
  const [fx,fz]=arch.front,[ex,ez]=b.p.at(b.p.indexOf(arch.front)-1)!
  const length=Math.hypot(ex-fx,ez-fz),mid=Math.hypot(arch.x-fx,arch.z-fz)
  assert.ok(mid>bayHalf+5&&length-mid>bayHalf+5,`${mid} of ${length}`)
  // Exactly one end wall, facing the square across the avenue, takes the portico.
  const ends=b.p.flatMap((a,i)=>{
    const end=b.p[(i+1)%b.p.length]
    return portico151(b.p,a,end)?[Math.hypot(end[0]-a[0],end[1]-a[1])]:[]
  })
  assert.equal(ends.length,1)
  assert.ok(ends[0]>14.4+1,String(ends[0]))
})
