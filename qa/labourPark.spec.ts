import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,nearest,distance,inArea} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {labourParkSouth} from '../src/labourParkPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const road=(id:number)=>world.city.roads.find(r=>r.id===id)!

test('Labour Glory retains the historical axis and the network of southern approaches',()=>{
  const axis=road(87175745)
  assert.equal(axis.surface,'asphalt')
  assert.ok(axis.w>=3)
  assert.deepEqual(axis.p,city.roads.find(r=>r.id===axis.id)?.p)
  for(const id of [556890859,556890860,556890861,556890862,1354158878,1354162208]){
    const trail=road(id)
    assert.equal(trail.surface,'ground',String(id))
    assert.ok(trail.p.every(p=>!world.wall(...p,.18)),String(id))
  }
  for(const id of [36577578,36577585,796300426,1012112828]){
    assert.deepEqual(road(id),city.roads.find(r=>r.id===id))
  }
})

test('Labour Glory lights the main walk and keeps the cross-country tracks clear',()=>{
  const paths=world.city.roads.filter(r=>r.p.some(([x,z])=>x>=313&&x<=600&&z>=303&&z<=877))
  const park=city.areas.find(a=>a.type==='park'&&inArea(500,600,a))!
  const range=([x,z]:Point)=>labourParkSouth(x,z)&&x>399&&x<578&&z>325&&z<805&&inArea(x,z,park)
  const fixtures=[...world.cells.values()].filter(c=>c.i>=3&&c.i<=4&&c.j>=2&&c.j<=6)
    .flatMap(c=>parkWalks(world,c)).filter(({x,z})=>range([x,z]))
  const lamps=fixtures.filter(f=>f.kind==='lamp')
  assert.ok(lamps.length>=3)
  const axis=road(87175745)
  assert.ok(lamps.every(({x,z})=>axis.p.slice(1)
    .some((b,i)=>distance([x,z],nearest(x,z,axis.p[i],b))<4)),JSON.stringify(lamps))
  for(const {x,z} of fixtures){
    assert.ok(paths.every(r=>r.p.slice(1).every((b,i)=>
      distance([x,z],nearest(x,z,r.p[i],b))>=r.w/2+.4)))
  }
})
