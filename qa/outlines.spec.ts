import {institutions} from '../src/institutionPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resolvedOutlines} from '../src/outlines.ts'
import {inside} from '../src/geography.ts'
import type {City,Building,Point} from '../src/types.ts'
import {footprint} from '../src/massing.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'

const data:City=surveyWorld.city
const w=surveyWorld.world
const find=(id:number)=>w.city.buildings.find(b=>b.id===id)!

test('a single shell owns glass, collision and the entrance in each reviewed overlap',()=>{
  for(const [owner,duplicate] of [[506983650,60905919],[5674894,5674897],[877446072,354665480]]){
    const kept=find(owner)
    assert.ok(kept)
    assert.ok(data.buildings.some(b=>b.id===duplicate))
    assert.ok(!find(duplicate))
    const [x,z]=kept.p[0]
    assert.ok(!w.near(x,z).walls.some(b=>b.id===duplicate))
  }
  assert.deepEqual(find(5674894).entrances,[[2425.35,2186.38]])
  for(const manual of [138150860,164372305,312042971,92417267])assert.ok(find(manual))
})

test('the sections of Volodymyra Ukraintsia 36-А stay inside its single shell',()=>{
  const block=w.city.buildings.find(b=>b.id===14364830&&b.p.length===16)!
  const source=data.buildings.find(b=>b.id===14364830&&b.p.length===16)!
  assert.deepEqual(block.p,source.p)
  assert.ok(w.doors.get(block)?.length)
  for(const id of [14364832,14364833]){
    const section=data.buildings.find(b=>b.id===id)!
    assert.ok(!find(id))
    const [x,z]=section.p[0]
    assert.ok(!w.near(x,z).walls.some(b=>b.id===id))
    // A height, an address or a corner off the block makes it its own building again.
    for(const change of [{levels:5},{number:'36-Б'},{entrances:[section.p[0]]},{p:[[0,0],...section.p.slice(1)]}]){
      const edited={...section,...change} as Building
      assert.deepEqual(resolvedOutlines([source,edited]),[source,edited])
    }
  }
})

test('Babury 10 and Yuvileinyi 81 keep both addresses without drawing the east section twice',()=>{
  const whole=data.buildings.find(b=>b.id===6152833)!
  const section=data.buildings.find(b=>b.id===12800385)!
  for(const {world} of [surveyWorld,packedWorld]){
    const west=world.city.buildings.find(b=>b.id===whole.id)!
    const east=world.city.buildings.find(b=>b.id===section.id)!
    assert.deepEqual([west.number,east.number],['10','81'])
    assert.deepEqual(west.party,east.party)
    assert.ok(Math.abs(footprint(whole).area-footprint(west).area-footprint(east).area)<.01)
    assert.deepEqual(east.p,section.p)
    for(const b of [east,west])assert.equal(buildingStyle(b).levels,9)
    assert.ok(inside(-5814,3897,east.p)&&!inside(-5814,3897,west.p))
    assert.ok(world.wall(-5814,3897,.32))
  }
  const moved:Building={...section,p:[[0,0],...section.p.slice(1)]}
  assert.deepEqual(resolvedOutlines([whole,moved]),[whole,moved])
})

test('Sobornyi 156 and Dontsova 4 share just a party wall, with three lane approaches to 4',()=>{
  const long=find(112577443),wing=find(1285137003)
  assert.equal(long.number,'156')
  assert.equal(wing.number,'4')
  const mid:Point=[2618,1474]
  assert.ok(inside(...mid,wing.p))
  assert.ok(!inside(...mid,long.p))
  assert.equal(long.p.filter(p=>wing.p.some(([x,z])=>x===p[0]&&z===p[1])).length,2)
  assert.equal(w.doors.get(wing)?.length,3)
  assert.equal(data.buildings.find(b=>b.id===long.id)!.p.length,6)
})

test('a changed source ring, new entrance or missing counterpart cancels the review',()=>{
  const a=data.buildings.find(b=>b.id===60905919)!,b=find(506983650)
  const edited:Building={...a,p:[[0,0],...a.p.slice(1)]}
  assert.deepEqual(resolvedOutlines([edited,b]),[edited,b])
  assert.equal(resolvedOutlines([{...a,entrances:[a.p[0]]},b]).length,2)
  assert.deepEqual(resolvedOutlines([a]),[a])
  assert.equal(resolvedOutlines(w.city.buildings).length,w.city.buildings.length)
})

test('the fitted stair row of 156 faces the service lane and never opens into the shops',()=>{
  const doors=w.doors.get(find(112577443))??[]
  assert.equal(doors.length,5)
  for(const {p,to,source} of doors){
    assert.equal(source,'lane')
    assert.ok(to&&to[0]>p[0]&&to[1]<p[1])
  }
})

test('a school relation and its identical outer way render once with one public entrance',()=>{
  const pairs=[
    [10918594,192423832,'15',3,undefined,[-6134.94,2276.44]],
    [21682487,1568762903,'73-А',4,'w1568762909',[13605.085,-5561.225]]
  ] as const
  const duplicates=new Map<string,number[]>()
  for(const b of data.buildings.filter(b=>b.type==='school')){
    const k=b.p.map(p=>p.join(',')).sort().join('|')
    duplicates.set(k,[...duplicates.get(k)??[],b.id])
  }
  assert.deepEqual([...duplicates.values()].filter(g=>g.length>1).map(g=>g.sort()).sort(),
    pairs.map(([owner,outer])=>[owner,outer].sort()).sort())
  for(const [owner,outer,number,count,campus,[x,z]] of pairs){
    const source=data.buildings.find(b=>b.id===owner)!,wall=data.buildings.find(b=>b.id===outer)!
    const school=find(owner),plan=institutions.get(school)!
    assert.deepEqual(source.p,wall.p)
    assert.equal(source.levels,undefined)
    assert.equal(school.levels,wall.levels)
    assert.equal(buildingStyle(school).levels,count)
    assert.equal(school.number,number)
    assert.equal(school.name,source.name)
    assert.equal(plan.kind,'school')
    assert.ok(plan.main&&plan.front)
    assert.equal(plan.campus?.id,campus)
    assert.ok(Math.hypot(plan.front.door[0]-x,plan.front.door[1]-z)<.01)
    assert.equal(find(outer),undefined)
    assert.deepEqual(w.near(x,z).walls.filter(b=>b.id===owner||b.id===outer).map(b=>b.id),[owner])
    for(const change of [{p:[[0,0],...wall.p.slice(1)]},{entrances:[wall.p[0]]},{levels:6},{number:'1'}]){
      const edited={...wall,...change} as Building
      assert.deepEqual(resolvedOutlines([edited,source]),[edited,source])
    }
  }
})

test('three Baburka school courts stay open without a second public entrance',()=>{
  for(const {world,city} of [surveyWorld,packedWorld]){
    for(const [id,area,doorX,doorZ] of [[2664173,961,-5039.465,3187.27],[10918594,369.68,-6134.94,2276.44]]){
      const raw=city.buildings.find(b=>b.id===id)!
      const main=world.city.buildings.find(b=>b.id===id)!,wing=world.city.buildings.find(b=>b.id===-id)!
      assert.ok(Math.abs(footprint(raw).area-footprint(main).area-footprint(wing).area-area)<.01)
      assert.ok(!institutions.get(wing)?.front)
      const front=institutions.get(main)!.front!
      assert.ok(Math.hypot(front.door[0]-doorX,front.door[1]-doorZ)<.01)
      for(let d=2;d<10;d++)assert.ok(!world.wall(doorX+d*front.normal[0],doorZ+d*front.normal[1],.32))
    }
    for(const [x,z] of [[-5047,3226],[-5041,3260],[-6188,2256]])assert.ok(!world.wall(x,z,.32))
    for(const [x,z] of [[-5047,3243],[-6205,2255]])assert.ok(world.wall(x,z,.32))
  }
})
