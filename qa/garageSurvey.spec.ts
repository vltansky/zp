import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedCity} from './packedCity.ts'
import {importSource} from './mount.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {clockwise} from '../src/storefronts.ts'
import {garageBays,garageDoors,garageSections,garageTop} from '../src/garageFronts.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'
import {packedWorld} from './packedWorld.ts'

test('the complete garage layer has collision, usable gates and finite meshes at each LOD',async()=>{
  const {World,buildBuildings}=await importSource(`
    export {World} from './src/geography.ts'
    export {buildBuildings} from './src/buildings.ts'`)
  const city:City=packedWorld.city
  const world=packedWorld.world
  const blocked=(x:number,z:number,r:number)=>world.wall(x,z,r)
  const rows=(world.city as City).buildings.filter(b=>b.type==='garage'||b.type==='garages')
  const survey=rows.filter(b=>b.garageEdges)
  // The footprint import took the summerhouse at Правди 3-А for a garage.
  assert.equal(survey.length,1750) // 722 from data/garage_beyond.py; includes both rows at Чумаченка 15-Г and one at Європейська 8
  assert.ok(survey.some(b=>b.id===-10944286301),'Yevropeiska 8')
  assert.equal(new Set(survey.map(b=>b.id)).size,survey.length)
  // Count source rings too: clipping can split a single OSM way.
  const source:City=surveyCity
  const mapped=source.buildings.filter(b=>b.type==='garage'||b.type==='garages')
  const originals=new Set(mapped.map(b=>b.id))
  assert.deepEqual(rows.filter(b=>originals.has(b.id)).map(b=>b.id).sort(),mapped.map(b=>b.id).sort())
  assert.ok(rows.some(b=>b.id===90120330021),'Krut 1/5')
  assert.ok(survey.some(b=>b.id===92000031487),'Prymachenko 4-A')
  const blank=[],buried=[]
  for(const row of rows){
    let gates=0
    for(const b of garageSections(row,world.height)){
      const p=clockwise(b.p)
      const heights=p.map(([x,z])=>world.height(x,z))
      const {rise,levels}=buildingStyle(b)
      const top=garageTop(b,world.height,heights.reduce((a,b)=>a+b)/p.length+rise*levels+.14)
      if(b.garageEdges){
        assert.equal(p,b.p)
        const x=(p[0][0]+p[2][0])/2,z=(p[0][1]+p[2][1])/2
        if(!blocked(x,z,.2)||world.wet(x,z))buried.push(b.id)
      }
      for(const i of garageBays(b,p,blocked)){
        const [x,z]=p[i],[a,c]=p[(i+1)%p.length],length=Math.hypot(a-x,c-z)
        garageDoors({x,z,u:(a-x)/length,v:(c-z)/length,length,panel(){gates++}},b.id,top,world.height,2,blocked)
      }
    }
    if(!gates)blank.push(row.id)
  }
  console.log({rows:rows.length,blank,buried})
  for(const lod of [0,1,2]){
    for(let i=0;i<rows.length;i+=40){
      const group=buildBuildings(rows.slice(i,i+40),world.height,lod,world.doors,[],blocked)
      assert.ok(group.children.length)
      for(const mesh of group.children)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    }
  }
  assert.deepEqual(buried,[])
  assert.deepEqual(blank,[])
})

test('stepped row keeps the same endpoints and uphill headroom on each shell',()=>{
  const row={type:'garages',id:1,p:[[0,0],[0,27],[6,27],[6,0]],garageEdges:[0]} as City['buildings'][number]
  const height=(x:number,z:number)=>z*.14-x*.04
  const sections=garageSections(row,height)
  assert.ok(sections.length>1)
  assert.deepEqual(sections[0].p[0],row.p[0])
  assert.deepEqual(sections.at(-1)!.p[1],row.p[1])
  for(const [i,s] of sections.entries()){
    if(i)assert.deepEqual(s.p[0],sections[i-1].p[1])
    const mid=(s.p[0][1]+s.p[1][1])/2
    assert.ok(garageTop(s,height,0)>=height(0,mid)+2.48)
  }
})

test('the cooperative at Dniprovski Porohy 29-А keeps all mapped ground plans',()=>{
  const {world}=packedWorld
  const rows=world.city.buildings.filter(b=>b.name==='Гаражний кооператив')
  assert.deepEqual(rows.map(b=>b.id).sort(),[475887378,475887380,475887381])
  for(const row of rows){
    assert.equal(row.type,'garages')
    assert.equal(buildingStyle(row).levels,1)
    assert.deepEqual(row.p,surveyCity.buildings.find(b=>b.id===row.id)!.p)
    const x=row.p.reduce((s,p)=>s+p[0],0)/row.p.length,z=row.p.reduce((s,p)=>s+p[1],0)/row.p.length
    assert.ok(world.wall(x,z,.5))
  }
})
