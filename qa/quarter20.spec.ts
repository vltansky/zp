import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {World,distance,inside} from '../src/geography.ts'
import {onCampusPaving} from '../src/institutionPlan.ts'
import type {City,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('the photographed lyceum approach climbs at the northwest end of the front wall',()=>{
  const step=world.approaches.find(a=>a.buildingId===164362734)
  assert.ok(step?.steps,'the entrance has a physical stair')
  const at=(d:number):Point=>[step.x-step.v*d,step.z+step.u*d]
  assert.ok(distance([step.x,step.z],[774.25,394.11])<7.5)
  assert.ok(world.ground(...at(.8))>world.ground(...at(4.5))+.4)
  assert.ok(!world.wall(...at(2),.37))
  assert.ok(world.wall(...at(2),.84))
  for(let d=.7;d<4;d+=.08)
    assert.ok(Math.abs(world.ground(...at(d))-world.ground(...at(d+.08)))<.19,`continuous stair at ${d.toFixed(2)} m`)
  assert.ok(onCampusPaving(...at(4.5)))
  for(const [x,z] of [[784.17,427.155],[783.38,428.14],[782.62,429.1]])
    assert.ok(onCampusPaving(x,z)&&!world.wall(x,z,.42))
})

test('the activity court and period annexes are inside the lyceum fence',()=>{
  const campus=city.campuses!.find(c=>c.id==='w164362735')!
  assert.ok(inside(827,358,campus.p)&&onCampusPaving(827,358))
  assert.ok(!world.wall(827,358,.43))
  for(const p of [[796,380],[826.8,403]] as Point[]){
    assert.ok(inside(...p,campus.p))
    assert.ok(world.wall(...p,.2),'annex has a solid footprint')
  }
})

test('the courtyard walks do not create vehicle access to the school or alter the neighbouring arch',()=>{
  const way=world.city.roads.find(r=>r.id===664585092)!
  assert.deepEqual(way,city.roads.find(r=>r.id===664585092))
  const paths=world.city.roads.filter(r=>r.id<=-1643627280&&r.id>=-1643627289)
  assert.equal(paths.length,3)
  for(const {p} of paths)for(let j=1;j<p.length;j++){
    for(let t=0;t<=20;t++){
      const x=p[j-1][0]+(p[j][0]-p[j-1][0])*t/20
      const z=p[j-1][1]+(p[j][1]-p[j-1][1])*t/20
      assert.ok(!world.wall(x,z,.38),`clear courtyard walk at ${x}, ${z}`)
    }
  }
})


test('the 2016 arch connects the lane with the court and leaves the low railing beside it',()=>{
  const road=world.city.roads.find(r=>r.id===-1643627290)!
  assert.ok(road)
  const [[x,z],[u,v]]=road.p
  for(let i=0;i<=100;i++){
    const a=x+(u-x)*i/100,b=z+(v-z)*i/100
    assert.ok(!world.wall(a,b,.37))
    assert.ok(!world.wall(a,b,.84),`vehicle along the opening at ${i}%`)
  }
  assert.ok(world.wall(947.73,311.23,.3))
  assert.ok(!world.wall(947.03,312.06,.36))
})

test('155 has six clear links from the inner walls and parking off the drive',()=>{
  const home=world.city.buildings.find(b=>b.id===164362728)!
  const links=world.walkPlans.get(home)!
  assert.equal(links.length,6)
  for(const {p,to} of links){
    assert.ok(to&&distance(p,to)<9)
    assert.ok(!world.wall(...to,.32))
    assert.ok(world.near(...to).walks.some(d=>d.p===p))
  }
  const lot=world.city.areas.find(a=>a.id===-1643627291)!
  assert.equal(lot.parking?.cars.length,3)
  for(const [x,z] of lot.parking!.cars){
    assert.ok(inside(x,z,lot.p))
    assert.ok(world.near(x,z).parked.some(c=>c.x===x&&c.z===z))
  }
})
