import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {enclosures} from '../src/enclosures.ts'
import type {Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
test('only the surveyed culture centre gets the Parkova service yard',()=>{
  const halls=city.buildings.filter(b=>/палац культури|будинок культури/i.test(b.name??''))
  assert.deepEqual(halls.map(b=>b.id).sort(),[163560005,165373102,167623494,311086246,52501586])
  for(const b of halls){
    const [x,z]=b.p[0],blocks:Blocker[]=[]
    enclosures(world,world.near(x+24,z+54),0,blocks)
    assert.equal(blocks.some(([u,v])=>Math.hypot(u-x-22.12,v-z-55.35)<.4),b.id===52501586)
  }
})
test('solid fence down the hill, open footpath and matching collision through LOD changes',()=>{
  for(const lod of [0,1,2]){
    const blocks:Blocker[]=[]
    enclosures(world,world.near(404,134),lod,blocks)
    const blocked=(x:number,z:number)=>blocks.some(([u,v,r])=>Math.hypot(u-x,v-z)<r+.28)
    for(let i=0;i<=100;i++){
      const t=i/100
      assert.ok(blocked(404+42*t,134+29*t),'sheet '+i)
      assert.ok(!blocked(397.2+45.34*t,134.67+33.42*t),'path '+i)
    }
  }
})
test('side entrance has distinct, walkable treads above the plaza',()=>{
  const levels=new Set<number>()
  for(let i=0;i<=40;i++){
    const d=4-i*.09,x=381.88+7*.795-d*.606,z=78.65+7*.606+d*.795
    const y=world.ground(x,z)
    if(y>world.height(x,z)+.04)levels.add(y)
  }
  assert.equal(levels.size,5)
})

test('service porch has two risers and a clear entrance on both pages',()=>{
  const levels=new Set<number>()
  for(const t of [-.6,-.2,1,5,7,10,16]){
    const x=404+(t-2.64)/Math.sqrt(10),z=134-(3*t+.88)/Math.sqrt(10)
    const blocks:Blocker[]=[]
    enclosures(world,world.near(x,z),0,blocks)
    assert.ok(blocks.every(([u,v,r])=>Math.hypot(x-u,z-v)>r+.32))
    levels.add(world.ground(x,z))
  }
  assert.equal(levels.size,2)
})

test('the principal stair carries walkers and stops cars near both ends of the glazed front',()=>{
  const a=world.approaches.find(a=>a.buildingId===52501586)!
  for(const s of [-43,-32,0,32,43]){
    const x=a.x+a.u*s-a.v*2,z=a.z+a.v*s+a.u*2
    assert.ok(a.paved(x,z))
    assert.equal(world.ground(x,z),a.floor)
    assert.ok(a.blocked(x,z,.93))
    assert.ok(!a.blocked(x,z,.32))
  }
})

test('the yard turns behind the circular bed without cutting the two paths',()=>{
  for(const lod of [0,1,2]){
    const blocks:Blocker[]=[]
    for(const z of [118,151])enclosures(world,world.near(468,z),lod,blocks)
    const blocked=(x:number,z:number,pad=.3)=>blocks.some(([u,v,r])=>Math.hypot(u-x,v-z)<r+pad)
    for(const [x,z] of [[446,163],[445.5,156],[445,149],[452.5,142],[460,135],[477,125],[483,119],[484,103]])
      assert.ok(blocked(x,z),'return '+[x,z,lod])
    for(const id of [556890873,556890874,556890875,87175749]){
      const path=world.city.roads.find(r=>r.id===id)!.p
      for(let i=1;i<path.length;i++){
        const [a,b]=path[i-1],[u,v]=path[i]
        for(let j=0;j<=100;j++)assert.ok(!blocked(a+(u-a)*j/100,b+(v-b)*j/100,id===556890873?1:3),'path '+id)
      }
    }
  }
})

test('the park entry descends beside the fence with three level changes across the walk',()=>{
  const walk=city.roads.find(r=>r.id===556890873)!.p
  const [x,z]=walk[2],dx=walk[1][0]-x,dz=walk[1][1]-z,len=Math.hypot(dx,dz)
  for(const d of [-4.48,-4,-3,0,.85]){
    const at=(t:number)=>world.ground(x+(t*dx-d*dz)/len,z+(t*dz+d*dx)/len)
    const levels=[at(16.8),at(17.25),at(17.7),at(18.15)]
    for(let i=1;i<levels.length;i++)assert.ok(levels[i-1]-levels[i]>.09&&levels[i-1]-levels[i]<.18)
    for(let i=60;i<200;i++)assert.ok(Math.abs(at(i/10)-at((i+1)/10))<.18,[d,i,at(i/10),at((i+1)/10)].join(','))
  }
})
