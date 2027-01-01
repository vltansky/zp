import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import type {Point} from '../src/types.ts'
import {shkilna7,shops,stairs,streetEdge} from '../src/places/scenery/shkilnaPlan.ts'
import {boiler,chimney,office,pipe,streetFrame} from '../src/places/scenery/shkilnaDepotPlan.ts'
import {longBlock,brickRow,blockFronts,panelEnds,pharmacy,rowFronts,station,tower,trade} from '../src/places/scenery/shkilnaRowPlan.ts'

const {world}=surveyWorld
const building=(id:number)=>world.city.buildings.find(b=>b.id===id)!
// Along the street wall from its north-western end, then out to the street.
function beside(p:readonly Point[],edge:number,s:number,out:number):Point{
  const a=p[edge],b=p[(edge+1)%p.length],[from,to]=a[0]<b[0]?[a,b]:[b,a]
  const w=Math.hypot(to[0]-from[0],to[1]-from[1]),u=(to[0]-from[0])/w,v=(to[1]-from[1])/w
  return [from[0]+u*s+v*out,from[1]+v*s-u*out]
}
const riverside=(p:readonly Point[],edge:number,s:number,out:number)=>beside(p,edge,s,-out)

test('Shkilna 7 opens eight stairs to the street and its shops are solid',()=>{
  const b=building(shkilna7),edge=streetEdge(b.p)
  assert.equal(b.entrances?.length,stairs.length)
  for(const s of stairs)assert.ok(!world.wall(...riverside(b.p,edge,s,.8),.3),`door at ${s}`)
  for(const shop of shops)assert.ok(world.wall(...riverside(b.p,edge,(shop.from+shop.to)/2,.7),.2),`shop at ${shop.from}`)
  assert.ok(!world.doors.get(b)?.some(d=>d.posts),'generic porch posts have no matching canopy')
})

test('the heating main and chimney of the boiler house stop a walker',()=>{
  const {p}=building(boiler),{edge}=streetFrame(p)
  for(const s of [pipe.from+2,(pipe.from+pipe.to)/2,pipe.to-2])assert.ok(world.wall(...beside(p,edge,s,pipe.out),.2),`pipe at ${s}`)
  assert.ok(!world.wall(...beside(p,edge,3.4,.8),.3),'service door')
  assert.ok(world.wall(...chimney.p,.2))
  assert.equal(building(office).entrances?.length,1)
})

test('the row from Ukrainska to Zaporizka keeps the corners its fronts are measured from',()=>{
  const wall=(id:number,a:number,b:number,min:number,max:number)=>{
    const {p}=building(id),w=Math.hypot(p[b][0]-p[a][0],p[b][1]-p[a][1])
    assert.ok(w>min&&w<max,`${id}: ${w}`)
    // Each of these walls looks across the lawn at the carriageway.
    const road=world.city.roads.find(r=>r.id===162885482)!.p
    const near=([x,z]:Point)=>Math.min(...road.slice(1).map((q,i)=>{
      const [ax,az]=road[i],dx=q[0]-ax,dz=q[1]-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
      return Math.hypot(ax+dx*t-x,az+dz*t-z)
    }))
    const middle:Point=[(p[a][0]+p[b][0])/2,(p[a][1]+p[b][1])/2]
    const centre:Point=[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]
    assert.ok(near(middle)<near(centre),`${id} faces the street`)
    return w
  }
  for(const id of panelEnds.keys())wall(id,2,1,11,14)
  wall(trade,3,4,44,47);wall(tower,0,3,11,13);wall(pharmacy,5,6,21,25)
  for(const [id,fronts] of [[brickRow,rowFronts],[longBlock,blockFronts]] as const){
    const w=wall(id,0,3,95,140)
    for(const [i,f] of fronts.entries()){
      assert.ok(f.from>=0&&f.to<w&&f.from<f.to,`${id} front ${i}`)
      assert.ok(!i||f.from>=fronts[i-1].to,`${id} fronts ${i-1} and ${i} overlap`)
      assert.ok(f.door===undefined||f.door>f.from&&f.door<f.to)
    }
  }
  const {p}=building(brickRow)
  assert.equal(station(p,0,3,...p[1]),undefined)
  assert.ok(Math.abs(station(p,0,3,...p[3])!-134.8)<.1)
})

test('the yellow rail stops a walker, leaves the crossing open and stays off the walk',()=>{
  const rails=(world.city.details??[]).filter(d=>d.id.startsWith('shkilna/rail'))
  assert.equal(rails.length,5)
  for(const {p} of rails){
    assert.equal(p.length,2)
    assert.ok(world.wall((p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2,.2))
  }
  // Crossing 354412758 meets the walk here.
  assert.ok(!world.wall(3692.6,2732.7,.35))
  for(const [x,z] of [[3690.98,2733.32],[3715,2763.4],[3737.97,2792.1],[3800,2867.2]])assert.ok(!world.wall(x,z,.4),`${x},${z}`)
})
