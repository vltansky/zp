import {surveyWorld} from './surveyWorld.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {nearest,type Edge} from '../src/geography.ts'
import {trackBed,railOffset,tramAt,bridgeShoulder} from '../src/tramPlan.ts'

const {city,world}=surveyWorld
const tracks=[...new Set([...world.cells.values()].flatMap(c=>c.edges))].filter(e=>e.r.type==='tram')
const piece=(id:number)=>tracks.find(e=>e.r.id===id&&e.len>20)!
const center=({a,b}:Edge):[number,number]=>[(a[0]+b[0])/2,(a[1]+b[1])/2]

test('gauge describes inner faces and unpowered track keeps its rails',()=>{
  const all=city.roads.filter(r=>r.type==='tram')
  assert.equal(all.length,184)
  assert.equal(all.filter(r=>r.tramPower==='contact_line').length,181)
  assert.equal(all.find(r=>r.id===1252035273)?.tramPower,'no')
  assert.equal(all.filter(r=>r.gauge===1524).length,181)
  for(const r of all)assert.ok(Math.abs(railOffset(r)*2-.068-(r.gauge??1524)/1000)<1e-5)
})

test('Poshtova gets inset rails and the separate Zavodska alignment has exposed sleepers',()=>{
  const e=tracks.find(e=>e.r.id===813891113&&e.a[0]>4000&&e.a[0]<4200&&e.len>20)!
  assert.equal(trackBed(world,e,...center(e)),'paved')
  const z=piece(387592708)
  assert.equal(trackBed(world,z,...center(z)),'open')
  const [x,y]=center(e)
  assert.ok(tramAt(world.near(x,y),x,y))
  assert.ok(!tramAt(world.near(x,y),x+15,y))
})

test('parallel tram bridge tracks never fence the other track',()=>{
  const e=piece(448570225)
  assert.equal(trackBed(world,e,...center(e)),'bridge')
  const guards=[1,-1].map(side=>bridgeShoulder(world,e,...center(e),side).guard)
  assert.ok(guards.some(has=>!has))
})

test('the paired rails at the second Poshtova site have matching surfacing',()=>{
  const x=4607.31,z=3380.58
  const pair=world.near(x,z).edges.filter(e=>e.r.type==='tram'&&Math.hypot(nearest(x,z,e.a,e.b)[0]-x,nearest(x,z,e.a,e.b)[1]-z)<3.15)
  assert.equal(pair.length,2)
  for(const e of pair)assert.equal(trackBed(world,e,...nearest(x,z,e.a,e.b)),'paved')
})

test('the road bridge cannot put a parapet on the parallel track',()=>{
  const e=world.near(1593,-384).edges.find(e=>e.r.id===82490036)!
  assert.ok([-1,1].some(side=>!bridgeShoulder(world,e,...center(e),side).guard))
})

test('Poshtova spans are shared by two existing lamps and hang from active track only',()=>{
  const spans=[...world.cells.values()].flatMap(c=>c.tramTies??[])
  assert.ok(spans.some(t=>t.name==='вулиця Поштова'))
  const anchors=new Set<string>()
  for(const span of spans){
    for(const end of [span.a,span.b]){
      const key=end.join(',')
      assert.ok(!anchors.has(key))
      anchors.add(key)
    }
    assert.ok(span.hangers.length>0)
    for(const hanger of span.hangers){
      const [x,y,z]=hanger.at
      assert.ok(world.near(x,z).edges.some(e=>{
        const [u,v]=nearest(x,z,e.a,e.b)
        return e.r.tramPower==='contact_line'&&!e.r.bridge&&Math.hypot(u-x,v-z)<.001
      }))
      assert.ok(Math.abs(y-world.height(x,z)-6.2)<.18)
      assert.ok(hanger.top>y&&hanger.top-y<1.4)
    }
  }
})

test('tram decks reach the outer posts and meet shared carriageways across the gap',()=>{
  for(const id of [448570225,813891117,1006431812]){
    const e=tracks.find(e=>e.r.id===id)!
    for(const side of [-1,1]){
      const {width,guard}=bridgeShoulder(world,e,...center(e),side)
      if(guard)assert.ok(width>=1.65)
      else if(id===813891117)assert.ok(width>.4&&width<1.25)
    }
  }
})

test('both Vodolikarnia tram tracks are open at boarding and inset at the road crossing',()=>{
  for(const [id,x,z,cx,cz] of [
    [199832656,4907.75,-3303.52,4890,-3342],
    [839629305,4913.85,-3306.74,4895,-3344],
  ]){
    const bed=(x:number,z:number)=>{
      const edge=tracks.find(e=>{
        if(e.r.id!==id)return false
        const [u,v]=nearest(x,z,e.a,e.b)
        return Math.hypot(x-u,z-v)<1
      })
      assert.ok(edge)
      return trackBed(world,edge,...nearest(x,z,edge.a,edge.b))
    }
    assert.equal(bed(x,z),'open')
    assert.equal(bed(cx,cz),'crossing')
  }
})
