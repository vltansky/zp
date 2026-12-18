import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,nearest,distance} from '../src/geography.ts'
import {doorWalks,onGardenPath} from '../src/paths.ts'
import {courtyardFlowers,vergeSpecies} from '../src/herbaceous.ts'
import {vergePlants} from '../src/vergePlants.ts'
import {plantGeometry} from '../src/petals.ts'

test('the seeded shrub behind the blue kiosk stays off the path without stripping the verge',()=>{
  assert.ok(onGardenPath(-4.025,-181.331,.8))
  assert.ok(onGardenPath(-6.1,-181.55,.13))
  assert.ok(!onGardenPath(-6.839,-177.303,.4))
  assert.ok(!onGardenPath(-6.803,-177.31,.72))
  assert.ok(!onGardenPath(-5.923,-177.62,.62))
})

test('reconstruction uses all three existing tyre centres, both beds and leaves the doors clear',()=>{
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const home=w.city.buildings.find(b=>b.id===138150860)!
  const plants=courtyardFlowers(home.p)
  assert.deepEqual(courtyardFlowers(home.p),plants)
  assert.equal(new Set(plants.filter(p=>p.lift>0).map(p=>p.patch)).size,3)
  assert.ok(plants.filter(p=>!p.lift&&p.z< -155).length>20)
  assert.ok(plants.filter(p=>!p.lift&&p.z> -150).length>20)
  const edge=vergePlants(w)
  const roots=(x:number,z:number)=>{
    edge.reset(x,z)
    edge.finish()
    const list:string[]=[]
    for(const mesh of edge.group.children){
      assert.ok('isInstancedMesh' in mesh)
      for(let i=0;i<mesh.count;i++)list.push(String(mesh.instanceMatrix.array.slice(i*16,i*16+16)))
    }
    return list.sort()
  }
  const near=roots(-2,-146)
  assert.equal(new Set(near).size,plants.length)
  assert.deepEqual(roots(-6,-150),near)
  assert.deepEqual(roots(70,-470),[])
  assert.deepEqual(roots(-2,-146),near)
  for(const {x,z} of plants){
    for(const [u,v] of [[-1.78,-141],[1.29,-146.08],[2.9,-147.96]]){
      assert.ok(Math.hypot(x-u,z-v)>.34,'trunk at '+[u,v])
    }
    assert.ok(!w.wall(x,z,.18))
    for(const line of doorWalks(w))for(let i=1;i<line.length;i++){
      assert.ok(distance([x,z],nearest(x,z,line[i-1],line[i]))>1.02)
    }
  }
})

test('grass edge mix is deterministic and stays out of open lawns',()=>{
  const pixels=new Uint8Array(21*21).fill(224)
  const count=()=>Array.from({length:1024},(_,i)=>vergeSpecies(pixels,220,21,i*61))
  assert.equal(count().filter(Boolean).length,0)
  pixels[220+3]=0
  assert.ok(count().filter(Boolean).length>48)
  assert.deepEqual(count(),count())
  assert.ok(new Set(count()).size>=4)
})

test('seed spikes and petal fans are solid geometry with shaded leaves and rooted stems',()=>{
  for(const kind of ['plantain','foxtail','daisy','cosmos','marigold'] as const){
    const g=plantGeometry(kind),p=g.attributes.position
    assert.ok(p.count>40&&p.count<1300)
    assert.equal(p.count,g.attributes.color.count)
    assert.ok(g.index&&g.index.count%3===0&&g.index.count<3500)
    g.computeBoundingBox()
    const bounds=g.boundingBox!
    assert.ok(bounds.min.y<=0&&bounds.max.y>.12&&bounds.max.y<.85)
    assert.ok(bounds.max.x<.26&&bounds.min.x>-.26)
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
  }
})

test('the paved strip from the Poliaka shelter to its kerb excludes vegetation across the tile seam',async()=>{
  const {frame}=await import('../src/mapDetail.ts')
  const {streetLimits}=await import('../src/streetPlan.ts')
  const city=JSON.parse(readFileSync('data/city.json','utf8'))
  city.details=JSON.parse(readFileSync('data/details.json','utf8'))
  const w=new World(city)
  const s=w.near(167.88,-382.4).details.find(d=>d.id==='stop/1738581416')!
  const at=frame(s)
  for(const u of [-2.7,0,2.7])for(const d of [2.5,3.7,5,6.6]){
    const p=at(u,d)
    assert.ok(streetLimits(w.near(...p),w).onPlatform(...p),String(p))
  }
})

test('reduced flowers preserve the tip and diameter with less than a third of the triangles',()=>{
  for(const species of ['cosmos','daisy','marigold'] as const){
    const near=plantGeometry(species),far=plantGeometry(species,true)
    near.computeBoundingBox();far.computeBoundingBox()
    const p=near.boundingBox!,q=far.boundingBox!
    assert.ok(Math.abs(p.max.y-q.max.y)<.022)
    assert.ok(Math.abs(p.max.x-q.max.x)<.03)
    assert.ok(far.index!.count<near.index!.count/3)
  }
})
