import assert from 'node:assert/strict'
import test from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,isDrive,nearest} from '../src/geography.ts'
import type {City,Road} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
test('Synenka continues past the last driveable metre without creating a new route',()=>{
  const end=city.roads.find(r=>r.id===56234242)!.p.at(-1)!
  assert.deepEqual(end,[-4714,-1978.39])
  const cell=world.near(-4754,-1969)
  const road=cell.roads.find(r=>r.id===56234242&&r.p.some(([x])=>x < -4754))
  assert.ok(road)
  assert.deepEqual(road.p[0],end)
  assert.ok(!cell.edges.some(e=>e.r===road))
  assert.ok(world.wall(-4754,-1969,.3))
})

test('cut and exterior buildings have one render owner and leave map indexes unchanged',()=>{
  const buildings=[...world.cells.values()].flatMap(c=>c.buildings)
  for(const id of [98944312,98944318,98944321,98944327]){
    const matches=buildings.filter(b=>b.id===id)
    assert.equal(matches.length,1,String(id))
    assert.ok(matches[0].p.some(([x])=>x < -4714),String(id))
  }
  assert.ok(!world.city.buildings.some(b=>b.id===98944327))
  assert.ok(world.city.buildings.find(b=>b.id===98944312)!.p.every(([x])=>x>=-4714))
})

test('each main road cut at a map edge has a matching exterior endpoint',()=>{
  const [l,t,r,b]=city.bounds
  const types=new Set(['primary','secondary','tertiary','residential','unclassified','trunk'])
  const missing=[]
  let count=0
  for(const road of city.roads){
    if(road.bridge||!types.has(road.type))continue
    for(const p of [road.p[0],road.p.at(-1)!]){
      if(p[0]!==l&&p[0]!==r&&p[1]!==t&&p[1]!==b)continue
      count++
      if(!world.near(...p).roads.some(q=>q.id===road.id&&q!==road&&!world.city.roads.includes(q)&&
        Math.min(distance(p,q.p[0]),distance(p,q.p.at(-1)!))<.1))missing.push(road.id)
    }
  }
  assert.equal(count,177)
  assert.deepEqual(missing,[])
})

test('the Synenka sidewalk and surveyed canopy continue past the limit without a new collider',async()=>{
  const {pavement}=await import('../src/pavement.ts')
  const {decodeCrowns}=await import('../src/treeSurvey.ts')
  const cell=world.near(-4754,-1969)
  const bands=pavement(world,cell)
  assert.ok([...bands.walks,...bands.margins].some(s=>s.a[0]<-4730||s.b[0]<-4730))
  assert.ok(cell.outerCrowns)
  assert.ok([...decodeCrowns(cell.i,cell.j,cell.outerCrowns)].some(([x,z])=>x<-4714&&Math.hypot(x+4754,z+1969)<48))
})

test('outer peaks clear roads and closed footprints including restored school outlines',async()=>{
  const {decodeCrowns}=await import('../src/treeSurvey.ts')
  const {inside}=await import('../src/geography.ts')
  const {buildings,outlines,crowns}=city.scenery!
  const rings=[...buildings.map(b=>b.p),...outlines.map(([,p])=>p)]
  const [l,t,r,b]=city.bounds
  for(const [i,j,code] of crowns){
    const cell=world.at(i,j)
    for(const [x,z] of decodeCrowns(i,j,code)){
      assert.ok(x<l||x>r||z<t||z>b)
      for(const e of cell.outerEdges??[]){
        assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>e.r.w/2+2)
      }
      assert.ok(!rings.some(p=>inside(x,z,p)))
    }
  }
})

test('the former map edges are open along both requested streets and the Borodynskyi approaches',()=>{
  for(const [id,link] of [[56227130,117329348],[117329710,199621738],[185677959,185677935],
    [185677935,185677938],[185677938,132203459],
    [186865342,36902143],[725972186,36902136]]){
    const road=city.roads.find(r=>r.id===id)
    const approach=city.roads.find(r=>r.id===link)
    assert.ok(road&&approach&&isDrive(road)&&isDrive(approach),String(id))
    assert.ok(road.p.some(([x,z])=>x<-4114||x>7331||z<-4820),String(id))
    const connected=(a:Road,b:Road)=>a.p.some(p=>b.p.slice(1).some((q,i)=>
      distance(p,nearest(...p,b.p[i],q))<.3))
    assert.ok(connected(road,approach)||connected(approach,road),String(link))
    for(const [i,b] of road.p.slice(1).entries()){
      const a=road.p[i], n=Math.max(1,Math.ceil(distance(a,b)))
      for(let j=0;j<=n;j++){
        const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n
        assert.ok(!world.wall(x,z,.95)&&!world.wet(x,z),id+' at '+[x,z])
      }
    }
  }
})
