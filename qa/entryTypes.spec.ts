import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,distance,nearest} from '../src/geography.ts'
import type {Building,City,Road} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
const row=(id:number)=>world.doors.get(world.city.buildings.find(b=>b.id===id)!)??[]

test('the photographed courtyard of Hvardiiskyi 30 has stairs on the parallel lane, including the far end',()=>{
  const doors=row(114432041)
  assert.equal(doors.length,5)
  assert.ok(doors.every(d=>d.to&&world.street(...d.to).edge?.r.id===529213725))
  assert.ok(doors.some(d=>distance(d.p,d.to!)>14))
})

test('only one continuous long lane can qualify by its near edge',()=>{
  const b:Building={id:169,type:'apartments',levels:5,number:'19',p:[[0,0],[0,12],[60,12],[60,0]]}
  const full:Road={id:17,type:'service',w:3.8,p:[[-5,27],[65,27]]}
  const run=(...roads:Road[])=>new World({...city,roads,buildings:[b],campuses:[],items:[],details:[],areas:[],places:[],trees:undefined}).doors.get(b)
  assert.equal(run(full)?.length,3)
  assert.equal(run({...full,p:[[5,27],[30,27]]}),undefined)
  assert.equal(run({...full,p:[[0,28.5],[60,28.5]]}),undefined)
  assert.equal(run(full,{...full,id:18,p:[[0,-15],[60,-15]]}),undefined)
  assert.equal(run({...full,bridge:true}),undefined)
})

test('projecting supports are solid at both sides, never through the clear route to the entrance',()=>{
  let count=0
  for(const [building,doors] of world.doors)for(const d of doors){
    if(!d.posts)continue
    assert.ok(d.to)
    assert.equal(d.posts.length,2)
    for(const p of d.posts){
      assert.ok(world.wall(...p,.1),'unregistered support '+building.id)
      const q=nearest(...p,d.p,d.to)
      assert.ok(distance(p,q)>.52,building.id+' obstructs route')
      assert.ok(!world.wall(...q,.32))
    }
    count++
  }
  assert.ok(count>150,String(count))
  assert.ok(row(52500958).every(d=>d.posts))
  assert.ok(row(60908502).every(d=>!d.posts))
})

test('the arched porch has low side rails with a usable centre, independent of roof supports',()=>{
  const doors=row(60908502)
  assert.ok(doors.length)
  for(const d of doors){
    assert.ok(d.to)
    const dx=d.to[0]-d.p[0],dz=d.to[1]-d.p[1],len=Math.hypot(dx,dz)
    for(const side of [-1,0,1]){
      const x=d.p[0]+(.71*dx-side*dz)/len,z=d.p[1]+(.71*dz+side*dx)/len
      assert.equal(world.wall(x,z,.24),side!==0)
    }
  }
})
