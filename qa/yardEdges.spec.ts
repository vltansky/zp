import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import {streetPlan,streetLimits} from '../src/streetPlan.ts'
import {closeRoads} from '../src/paths.ts'
import {surveyWorld} from './surveyWorld.ts'

const {city,world:w}=surveyWorld
test('low kerbs follow lane-side garden edges, leaving every entrance accessible across tile boundaries',()=>{
  let count=0
  const lanes=new Set<number>(),seen=new Set<string>()
  for(const c of w.cells.values()){
    if(!c.edges.some(e=>e.r.type==='service'))continue
    const strips=streetPlan(w,c,1).strips.filter(s=>s.yard)
    if(!strips.length)continue
    assert.deepEqual(streetPlan(w,c,0).strips.filter(s=>s.yard),strips)
    assert.equal(streetPlan(w,c,2).strips.length,0)
    for(const s of strips){
      assert.ok(s.yard&&!closeRoads.has(s.yard))
      lanes.add(s.yard)
      for(const [a,b] of s.stones){
        const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
        assert.equal(w.near(x,z),c)
        const key=x.toFixed(3)+','+z.toFixed(3)
        assert.ok(!seen.has(key))
        seen.add(key)
        assert.ok(distance(a,b)<=1.251)
        for(const p of [a,b]){
          assert.ok(!w.wall(...p,.2))
          for(const d of w.near(...p).walks){
            if(d.to)assert.ok(distance(p,nearest(...p,d.p,d.to))>1.45,'blocked entrance at '+p)
          }
        }
        count++
      }
    }
  }
  assert.ok(lanes.size>100&&count>2000,JSON.stringify({lanes:lanes.size,count}))
})

test('low vegetation is sparse, owned once, clear of door walks and absent on distant pages',()=>{
  const trees=JSON.parse(readFileSync('data/trees.json','utf8'))
  trees.low=JSON.parse(readFileSync('data/yardCover.json','utf8'))
  // Parsing fresh JSON is ~3-4x faster in V8 than structuredClone on the 14.5 MB city object.
  const copy=JSON.parse(readFileSync('data/city.json','utf8'))
  copy.trees=trees
  const game=new World(copy)
  const seen=new Set<string>()
  for(const c of game.cells.values()){
    if(!c.low)continue
    const plan=streetPlan(game,c,0)
    assert.deepEqual(streetPlan(game,c,1).low,plan.low)
    assert.equal(streetPlan(game,c,2).low.length,0)
    for(const [x,z,h,d] of plan.low){
      assert.ok(h>=12&&h<=43&&d<=25)
      const id=x+','+z
      assert.ok(!seen.has(id)&&!game.wall(x,z,1))
      seen.add(id)
      assert.equal(game.near(x,z),c)
      for(const door of c.walks)if(door.to)assert.ok(distance([x,z],nearest(x,z,door.p,door.to))>2.5)
    }
  }
  assert.ok(seen.size>50&&seen.size<trees.low.length,String(seen.size))
})

test('existing facade doors get approach clearance without changing the chosen facade layout',()=>{
  const probes:[[number,number,number],[number,number,number]]=[
    [163559996,173.777115,-945.51],[115330949,1154.618571,1283.258214]
  ]
  for(const [id,x,z] of probes){
    const building=w.city.buildings.find(b=>b.id===id)!
    assert.equal(w.doors.has(building),false)
    const match=w.walkPlans?.get(building)?.find(d=>distance([x,z],d.p)<.01)
    assert.ok(match?.to&&match.source==='facade',String(id))
    assert.ok(w.near(x,z).walks.includes(match))
    assert.equal(w.street(...match.to).edge?.r.type,'service')
  }
  for(const [b,doors] of w.doors)assert.equal(w.walkPlans.get(b),doors)
})

test('worker street plans preserve shop exclusions across the city, including empty pages',()=>{
  let occupied=0,empty=0,index=0
  for(const c of w.cells.values()){
    // Check every cell with buildings or items plus a deterministic stride of empty cells.
    if(!c.buildings.length&&!c.items.length&&index++%20!==0)continue
    const expected=streetLimits(c,w).shops
    const planShops=streetPlan(w,c,2).shops
    const shops=planShops.length||!empty?structuredClone(planShops):planShops
    assert.deepEqual(shops,expected,`page ${c.i},${c.j}`)
    assert.equal(streetLimits(c,w,shops).shops,shops)
    if(shops.length)occupied++
    else empty++
  }
  assert.ok(occupied&&empty)
})

test('both painted banks stop at the bend below the Sobornyi 175 tower',()=>{
  const c=w.near(-300,-678),road=city.roads.find(r=>r.id===379542220)!
  const [a,b]=road.p.slice(1,3)
  const banks=[0,0],paint=new Set<number>()
  for(const strip of streetPlan(w,c,1).strips){
    if(strip.yard!==road.id)continue
    assert.ok(strip.paint)
    paint.add(strip.paint)
    for(const [p,q] of strip.stones){
      const x=(p[0]+q[0])/2,z=(p[1]+q[1])/2
      const foot=nearest(x,z,a,b)
      const side=(x-foot[0])*(b[1]-a[1])-(z-foot[1])*(b[0]-a[0])
      assert.ok(distance(foot,[x,z])>=road.w/2&&distance(foot,[x,z])<4.7)
      assert.ok(distance(foot,b)>2)
      banks[side>0?0:1]++
    }
  }
  assert.ok(banks.every(n=>n>=24),String(banks))
  assert.equal(paint.size,2)
})

test('unplanned facade links keep a clear walking strip and exclude tree trunks citywide',()=>{
  let paths=0
  for(const [b,row] of w.walkPlans)for(const d of row){
    if(d.source!=='facade'||!d.to)continue
    const q=d.to
    const path=w.near(...q).edges.some(e=>['footway','path','pedestrian'].includes(e.r.type)&&
      distance(q,nearest(...q,e.a,e.b))<.01)
    if(!path)continue
    paths++
    assert.ok(!w.doors.has(b))
    const n=Math.ceil(distance(d.p,q)*4)
    for(let i=2;i<=n;i++){
      const x=d.p[0]+(q[0]-d.p[0])*i/n,z=d.p[1]+(q[1]-d.p[1])*i/n
      assert.ok(!w.wall(x,z,.32)&&!w.wet(x,z),String(b.id))
      assert.ok(streetLimits(w.near(x,z),w).onWalk(x,z),String(b.id))
    }
  }
  assert.ok(paths>0)
})
