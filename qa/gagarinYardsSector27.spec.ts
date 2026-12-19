import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {forumRearPaving} from '../src/gagarinYardsSector27.ts'
import {inside,World} from '../src/geography.ts'
import {detailBlocked,frame,type MapDetail} from '../src/mapDetail.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const details:MapDetail[]=JSON.parse(readFileSync('data/details.json','utf8'))

test('the raised ECO boom keeps the road clear with a solid post off the carriageway',()=>{
  const gate=details.find(d=>d.id==='osm/n3881938165')!
  const lane=city.roads.find(r=>r.id===384838892)!
  const world=new World({...city,details:[gate]})
  const post=frame(gate)(2.48,0)
  assert.ok(lane.w/2+.2<2.48)
  assert.ok(detailBlocked(gate,...post,.22))
  assert.ok(world.near(...post).solids.includes(gate))
  assert.equal(detailBlocked(gate,...gate.p[0],1.05),false)
})

test('Forum paving crosses the tile seam and leaves the residential green strip separate',()=>{
  for(const [x,z] of [[2431.7,1334.5],[2432.3,1334.5],[2464,1356.4],[2473.5,1374.1]]){
    assert.ok(inside(x,z,forumRearPaving),String([x,z]))
  }
  assert.equal(inside(2466,1349,forumRearPaving),false)
})

const bundle=await build({entryPoints:['src/buildings.ts'],bundle:true,write:false,format:'esm',platform:'node',
  loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {buildBuildings}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))

for(const lod of [0,1,2])test('the ECO yard keeps its two-metre NE roof fall at LOD '+lod,()=>{
  const service=city.buildings.find(b=>b.id===414152309)!
  const roof=new Map<number,number>()
  const model=buildBuildings([service],()=>0,lod)
  model.traverse((m:{isMesh:boolean;geometry:{attributes:{position:{array:Float32Array}}}})=>{
    if(!m.isMesh)return
    const points=m.geometry.attributes.position.array
    for(let i=0;i<points.length;i+=3)roof.set(points[i],Math.max(points[i+1],roof.get(points[i])??-Infinity))
  })
  assert.equal(roof.size,4)
  const edges=[...roof].sort(([a],[b])=>a-b)
  for(const [i,[,height]] of edges.entries())assert.ok(Math.abs(height-(i<2?2.5:.5))<.012)
})
