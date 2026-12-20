import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {World,distance,inside,nearest} from '../src/geography.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the service shelter occupies the archival roof line without crossing the driveway',()=>{
  const point:Point=[1486,586]
  const shelter=world.city.buildings.find(b=>b.type==='shed'&&inside(...point,b.p))
  assert.ok(shelter)
  assert.equal(shelter.levels,1)
  assert.ok(world.wall(...point,.2))
  const lane=city.roads.find(r=>r.id===514248404)!
  for(const [k,a] of lane.p.entries())if(k>0)for(const q of shelter.p)
    assert.ok(distance(q,nearest(...q,a,lane.p[k-1]))>lane.w/2+1)
})

test('the photographed wing entrance lands at the rear wall of 186-A',()=>{
  const b=world.city.buildings.find(b=>b.id===1383635459)!
  const [p]=b.entrances??[]
  assert.ok(p)
  assert.ok(distance(p,nearest(...p,b.p[7],b.p[6]))<.02)
  const [a,end]=[b.p[7],b.p[6]],d=distance(a,end)
  const n:Point=[(a[1]-end[1])/d,(end[0]-a[0])/d]
  for(let s=.65;s<=4;s+=.15)assert.ok(!world.wall(p[0]+n[0]*s,p[1]+n[1]*s,.38))
})

test('six courtyard walk segments follow the parcels and the three mapped portals retain their axes',()=>{
  const local=world.city.roads.filter(r=>r.id<=-240600&&r.id>=-240605)
  assert.equal(local.length,6)
  for(const {id,p} of local)for(let j=1;j<p.length;j++){
    const [a,b]=[p[j-1],p[j]]
    for(let k=0;k<=20;k++){
      const u=k/20
      assert.ok(!world.wall(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,.38),`${id} segment ${j} at ${k}`)
    }
  }
  for(const id of [1353938033,763046204,763046212,514248404,514248405,130528151]){
    const road=world.city.roads.find(r=>r.id===id)!
    assert.deepEqual(road,city.roads.find(r=>r.id===id))
  }
})

test('three photographed entrances stay low and clear of the through drive',()=>{
  const landings=world.approaches.filter(a=>a.buildingId===112577435)
  assert.equal(landings.length,3)
  const targets:Point[]=[[1545.26,666.58],[1551.71,663.61],[1553.81,654.82]]
  for(const target of targets){
    const door=landings.find(a=>distance([a.x,a.z],target)<.25)
    assert.ok(door?.steps,`porch near ${target}`)
    const p=(d:number):Point=>[door.x-door.v*d,door.z+door.u*d]
    assert.ok(Math.abs(world.ground(...p(.44))-door.floor)<.015)
    assert.ok(door.floor-world.ground(...p(1.05))<.23)
    for(let d=.43;d<3;d+=.13)assert.ok(!world.wall(...p(d),.36),`walk to ${target}`)
  }
  const road=world.city.roads.find(r=>r.id===1353938033)!
  const [a,b]=road.p
  for(let i=0;i<=90;i++){
    const t=i/90
    assert.ok(!world.wall(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.84),`drive at ${t}`)
  }
})
