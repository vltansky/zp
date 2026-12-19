import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {buildBuildings} from './passageGeometry.mjs'
import {cityPayload} from '../cityPayload.mjs'
import {inArea,isDrive,World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {streetPlan} from '../src/streetPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const world=new World(city)
const player=new Player(world)

test('the Praktik forecourt joins the park paths and keeps the avenue-side lawn',()=>{
  const approach:Point[]=[[-8,-466.5],[0,-470],[3,-474],[6,-475],[12,-482]]
  const paving=world.city.areas.find(a=>a.id===-92417269)
  assert.equal(paving?.surface,'asphalt')
  for(const p of approach){
    assert.ok(inArea(...p,paving!),p.join(', '))
    assert.ok(world.near(...p).areas.includes(paving!))
    assert.ok(player.free(...p,false),p.join(', '))
  }
  for(const cell of new Set(approach.map(p=>world.near(...p)))){
    assert.ok(streetPlan(world,cell,0).low.every(([x,z])=>!inArea(x,z,paving!)))
  }
  for(const p of [[21,-464],[25,-467]] as Point[])assert.ok(!inArea(...p,paving!))
  assert.ok(!player.free(15,-471,false),'the pavilion still blocks movement')
})

test('the park paths and independent restaurant and flower-market approaches remain passable',()=>{
  for(const id of [1442414633,1442414635,379523586,379542593,379542594,1442414618,1436222633]){
    const road=world.city.roads.find(r=>r.id===id)
    assert.ok(road,String(id))
    assert.deepEqual(road,city.roads.find(r=>r.id===id))
    const drive=isDrive(road)
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[u,v]=road.p[i]
      const n=Math.ceil(Math.hypot(u-x,v-z)/.5)
      const yaw=Math.atan2(u-x,z-v)
      for(let k=0;k<=n;k++){
        const p:Point=[x+(u-x)*k/n,z+(v-z)*k/n]
        for(const heading of drive?[yaw,yaw+Math.PI]:[yaw]){
          assert.ok(player.free(...p,drive,heading,true),id+' '+p.join(', '))
        }
      }
    }
  }
})


test('the flower pavilion keeps a low arched roof at all three detail levels',()=>{
  const pavilion=world.city.buildings.find(b=>b.id===420159663)!
  const original=city.buildings.find(b=>b.id===pavilion.id)!
  assert.deepEqual(pavilion.p,original.p)
  assert.equal(pavilion.shop,'florist')
  assert.ok(!world.approaches.some(a=>a.buildingId===pavilion.id))
  for(const lod of [0,1,2] as const){
    const heights=new Set<number>()
    const mesh=buildBuildings([pavilion],()=>0,lod)
    mesh.traverse(o=>{
      const position='geometry' in o&&o.geometry.getAttribute('position')
      if(position)for(let i=0;i<position.count;i++)heights.add(Math.round(position.getY(i)*100))
    })
    assert.ok(Math.max(...heights)>390&&Math.max(...heights)<470,`single-storey roof at LOD ${lod}`)
    assert.ok([...heights].filter(h=>h>270&&h<=440).length>=3,`curved roof at LOD ${lod}`)
  }
})

test('the Praktik has a low roof and two corner caps without changing its footprint',()=>{
  const pavilion=world.city.buildings.find(b=>b.id===92417269)!
  assert.deepEqual(pavilion.p,city.buildings.find(b=>b.id===pavilion.id)?.p)
  for(const lod of [0,1,2] as const){
    const peaks:Set<string>=new Set()
    let top=0
    const mesh=buildBuildings([pavilion],()=>0,lod)
    mesh.traverse(o=>{
      const p='geometry' in o&&o.geometry.getAttribute('position')
      if(p)for(let i=0;i<p.count;i++){
        const height=p.getY(i)
        top=Math.max(top,height)
        if(height>5.02)peaks.add(p.getX(i)>20?'east':'north')
      }
    })
    assert.ok(top>5.02&&top<5.55,`low roof with pavilion caps at LOD ${lod}`)
    assert.deepEqual(peaks,new Set(['east','north']))
  }
})
