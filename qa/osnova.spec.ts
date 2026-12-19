import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {inArea,World} from '../src/geography.ts'
import {workstreams} from '../src/edu/index.ts'
import {osnovaAreas,osnovaBars,osnovaHoop,osnovaTrees} from '../src/edu/osnovaPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const id=60908580
const site=world.city.campuses.find(c=>c.id==='w167619815')!

test('Osnova serves the centre of the recessed elevation facing Novytskoho',()=>{
  assert.equal(workstreams.filter(w=>w.bespoke.includes(id)).length,1)
  const a=world.approaches.find(a=>a.buildingId===id)
  assert.ok(a?.steps,'the dated entrance needs a walkable stair')
  assert.equal(a.steps.edge,2)
  assert.equal(a.steps.count,4)
  const point=(u:number,d:number):Point=>[a.x+u*a.u-d*a.v,a.z+u*a.v+d*a.u]
  assert.ok(point(0,2)[0]<a.x&&point(0,2)[1]<a.z)
  for(const d of [.55,1.4,1.7,2.3,4,8,13,18])assert.ok(!world.wall(...point(0,d),.32,undefined,true))
  assert.ok(world.wall(...point(0,1.35),.93,undefined,true))
  assert.ok(world.ground(...point(0,1.2))>world.ground(...point(0,2.5))+.28)
  for(const u of [-2.22,2.22])assert.ok(world.wall(...point(u,.78),.32,undefined,true))
})
test('assembly apron, walkway and sport surface stay inside the mapped school grounds',()=>{
  const paved=(p:Point)=>world.near(...p).areas.some(a=>a.surface==='asphalt'&&a.use==='forecourt'&&inArea(...p,a))
  for(const p of [[1767.32,1067.77],[1749,1067],[1784,1120]] as const){
    assert.ok(paved([p[0],p[1]]),`missing paved surface at ${p}`)
  }
  const zones=world.city.areas.filter(a=>a.use==='forecourt'&&a.p.some(p=>inArea(...p,{p:site.p,type:'school'})))
  assert.ok(zones.length>=3)
  for(const area of osnovaAreas)assert.ok(world.city.areas.includes(area))
  const placements:Point[]=[...zones.flatMap(a=>a.p),...osnovaAreas.flatMap(a=>a.p),
    osnovaHoop.p,...osnovaBars.map(([x,z]):Point=>[x,z]),...osnovaTrees.map(([x,z]):Point=>[x,z])]
  for(const p of placements)assert.ok(inArea(...p,{p:site.p,type:'school'}),`scene detail outside school at ${p}`)
})

test('the approach from Novytskoho crosses a gate in the school fence',()=>{
  const [a,b]=site.p
  const x=a[0]+(b[0]-a[0])*.405,z=a[1]+(b[1]-a[1])*.405
  const d=Math.hypot(b[0]-a[0],b[1]-a[1])
  const nx=(a[1]-b[1])/d,nz=(b[0]-a[0])/d
  for(let step=-2;step<=2;step+=.2)assert.ok(!world.wall(x+nx*step,z+nz*step,.32,undefined,true))
  assert.ok(world.wall(x+nz*4,z-nx*4,.32,undefined,true),'the fence remains beside the gate')
})
