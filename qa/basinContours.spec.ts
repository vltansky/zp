import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,inside} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const w=new World(city),blocked=buildLandmarkObstacles(city)
const fountains=city.items.filter(i=>i.type==='fountain')
test('area fountains retain all mapped rings, including each terrace of the shared relation',()=>{
  const polygons=fountains.filter(i=>i.basin)
  assert.equal(polygons.length,14)
  assert.equal(polygons.filter(i=>i.basin?.relation===8332463).length,6)
  for(const {p,basin} of polygons)assert.ok(inside(...p,basin!.ring))
})
test('the long pool behind the administration has two solid ends and an open flank',()=>{
  assert.ok(blocked(2348,1064,.32))
  assert.ok(blocked(2328,1085,.32))
  assert.ok(!blocked(2331,1068,.32))
})
test('a grade break cannot lift one end of the western pool above the water plane',()=>{
  const a=w.height(-1505,-1487),b=w.height(-1465,-1545)
  assert.ok(Math.abs(a-b)<.2)
  assert.ok(blocked(-1465,-1545,.3))
})
test('a nozzle inside the park pond has no freestanding stone bowl',()=>{
  assert.ok(w.wet(2656.28,2383.2))
  assert.ok(blocked(2656.28,2383.2,.32))
  assert.ok(!blocked(2658.28,2383.2,.32))
})

test('the administration plaza reaches the pool, the footpaths and both ends',async()=>{
  const {paved}=await import('../src/groundGrid.ts')
  for(const p of [[2331,1068],[2345,1081],[2324,1090],[2352,1058]] as const)assert.ok(paved(p[0],p[1]),String(p))
  assert.ok(!paved(2318,1063))
})

test('the waterfront kerb stays clear of the fountain by the cafe',()=>{
  const way=city.roads.find(r=>r.id===1436487783)!
  const [a,b]=way.p
  for(let t=.55;t<.94;t+=.01){
    const x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1])
    assert.ok(!blocked(x+.783*way.w/2,z+.622*way.w/2,.21))
  }
})

test('fountain review cameras start outside the solid rims',()=>{
  for(const file of ['sprayViews','basinViews']){
    for(const {id,x,z} of JSON.parse(readFileSync(`qa/${file}.json`,'utf8'))){
      assert.ok(!blocked(x,z,.32),id)
    }
  }
})

test('tree roots stay off basin interiors and rims, including the far side of a page seam',async()=>{
  const {nearPool,mappedPool}=await import('../src/basinPlan.ts')
  assert.ok(nearPool(city,1204.25,1055.25))
  assert.ok(!nearPool(city,1192,1040))
  for(const item of fountains){
    const {p,basin}=item,ring=mappedPool(item)
    if(!ring||!basin)continue
    assert.ok(nearPool(city,...p))
    for(const q of ring)assert.ok(nearPool(city,...q),String(basin.way))
  }
})
