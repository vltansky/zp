import {paintRailEdges} from '../src/railPlatforms.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest,inArea} from '../src/geography.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {parkWalks} from '../src/parkWalks.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
test('historic single-storey station and neighbouring glazed hall keep separate profiles',()=>{
  const style=(id:number)=>buildingStyle(w.city.buildings.find(b=>b.id===id)!)
  assert.equal(style(199547954).levels,1)
  assert.ok(style(199547954).rise>5)
  assert.ok(style(199547956).rise>3.6)
})
test('wide station platforms have seats and lights with clearance from tracks and walking routes',()=>{
  const platforms=w.city.areas.filter(a=>a.use==='platform')
  const fittings=[...w.cells.values()].filter(c=>c.areas.some(a=>a.use==='platform')).flatMap(c=>parkWalks(w,c))
  const alex=platforms.find(a=>a.id===890133942)!
  const fixtures=fittings.filter(f=>inArea(f.x,f.z,alex))
  for(const kind of ['lamp','seat'])assert.ok(fixtures.some(f=>f.kind===kind&&Math.hypot(f.x-5576,f.z-3186)<100),kind)
  for(const {x,z} of fixtures){
    for(const e of w.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>(e.r.type==='rail'?4:e.r.w/2+.3))
  }
  assert.ok(!fittings.some(f=>platforms.some(a=>[867503044,839582851,1570810729].includes(a.id!)&&inArea(f.x,f.z,a))))
})

test('edge paint follows railway platforms and skips tram stops',()=>{
  const marked=new Set<number>()
  for(const area of w.city.areas.filter(a=>a.use==='platform')){
    const g={
      save(){},restore(){},beginPath(){},stroke(){},moveTo(){},
      lineTo(){marked.add(area.id!)}
    } as unknown as CanvasRenderingContext2D
    const owner=w.near(...area.p[0])
    paintRailEdges(g,w,{...owner,areas:[area]})
  }
  assert.deepEqual(marked,new Set([36901581,209058785,867503044,890133942,1496581351,-1328912630,-1328912631]))
})

test('the city-side station apron joins the entrance on both sides of the tile seam and spares the tree bed',async()=>{
  const {paved}=await import('../src/groundGrid.ts')
  for(const [x,z] of [[5544,3199.9],[5544,3200.1],[5560,3232],[5565,3244],[5573,3258]])assert.ok(paved(x,z),String(x))
  assert.ok(!paved(5553.75,3208.75))
  assert.ok(!paved(5554.33,3245.64))
})
