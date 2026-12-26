import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,inArea} from '../src/geography.ts'
import {clearParkPlanting,parkWalks} from '../src/parkWalks.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {fortressRing,wallRing,lateFortressPlayground,moundRise} from '../src/labourFortressPlan.ts'
import {ilyushin,planeClear} from '../src/labourParkMemory.ts'
import type {City,MapDetail,Point} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const details:MapDetail[]=JSON.parse(readFileSync('data/details.json','utf8'))
const world=new World({...city,details}),obstacle=buildLandmarkObstacles(world.city)
const wall=(x:number,z:number,r:number)=>world.wall(x,z,r)||obstacle(x,z,r)
const ring={type:'pitch',p:fortressRing}

test('the 2015 playground and its surface give way to the fortress',()=>{
  assert.ok(details.some(s=>s.id===lateFortressPlayground),'source playground still mapped')
  assert.ok(!world.city.details?.some(d=>d.id===lateFortressPlayground))
  assert.ok(!world.city.areas.some(a=>a.type==='pitch'&&a.p.every(p=>inArea(...p,ring))))
})

test('every mapped spur reaches the fortress through an opening',()=>{
  // West: arched gate. North and east: breaches. Ends sit on the ring.
  for(const id of [1158144379,1158144380,1158144381]){
    const spur=world.city.roads.find(r=>r.id===id)!
    const near=(p:Point)=>fortressRing.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<.5)
    const [from,end]=near(spur.p.at(-1)!)?[spur.p.at(-2)!,spur.p.at(-1)!]:[spur.p[1],spur.p[0]]
    assert.ok(near(end),String(id))
    assert.equal(spur.surface,'compacted')
    for(let k=0;k<=40;k++){
      const t=k/40
      assert.ok(!wall(from[0]+t*(end[0]-from[0]),from[1]+t*(end[1]-from[1]),.3),String(id))
    }
    const d=Math.hypot(end[0]-from[0],end[1]-from[1])
    for(const t of [-1.2,-.6,0,.6,1.2]){
      const p:Point=[end[0]+(end[0]-from[0])/d*t,end[1]+(end[1]-from[1])/d*t]
      assert.ok(!wall(...p,.3),`${id} blocked at ${t}`)
    }
  }
})

test('the walls close the ring between openings and the top is level',()=>{
  const n=wallRing.length
  let blocked=0,samples=0
  for(let i=0;i<n;i++){
    const a=wallRing[i],b=wallRing[(i+1)%n]
    for(let k=1;k<10;k++){
      samples++
      if(wall(a[0]+(b[0]-a[0])*k/10,a[1]+(b[1]-a[1])*k/10,.1))blocked++
    }
  }
  assert.ok(blocked/samples>.72,`${blocked}/${samples}`)
  const inside=[[562,341],[559,337],[565,346]].map(([x,z])=>world.ground(x,z))
  assert.ok(Math.max(...inside)-Math.min(...inside)<.25,inside.join())
  const foot=world.ground(562,372)
  assert.ok(inside[0]-foot>moundRise*.7,`${inside[0]} vs ${foot}`)
})

test('no generated park furniture lands inside the fortress',()=>{
  const fixtures=[...world.cells.values()].filter(c=>c.i>=3&&c.i<=4&&c.j>=2&&c.j<=3)
    .flatMap(c=>parkWalks(world,c))
  const inside=fixtures.filter(f=>inArea(f.x,f.z,ring))
  assert.deepEqual(inside,[])
})

test('the abandoned restaurant shell stands without a name',()=>{
  const shell=world.city.buildings.find(b=>b.id===469896875)
  assert.ok(shell,'OSM ruins way restored')
  assert.equal(shell.levels,3)
  assert.equal(shell.type,'commercial','a public hall without the institution plaque, not a block of flats')
  assert.equal(shell.name,undefined)
  assert.equal(shell.abandoned,true,'no sign: empty in 2014–2016')
  assert.equal(city.buildings.filter(b=>b.id===469896875).length,1,'imported once from the reviewed ruins')
  // No mapped path crosses the shell.
  for(const r of world.city.roads)for(const p of r.p)assert.ok(!inArea(...p,{type:'x',p:shell.p}),String(r.id))
})

test('the Il-18 stands on its apron at the end of the main walk, clear of paths',()=>{
  const axis=world.city.roads.find(r=>r.id===87175745)!
  const end=axis.p.at(-1)!
  assert.ok(Math.hypot(ilyushin.p[0]-end[0],ilyushin.p[1]-end[1])<50)
  const apron=world.city.areas.find(a=>a.type==='pedestrian'&&inArea(...ilyushin.p,a))
  assert.ok(apron,'apron under the aircraft')
  assert.ok(wall(...ilyushin.p,.3),'fuselage blocks')
  // Every mapped path near the aircraft stays walkable.
  for(const r of world.city.roads.filter(r=>r.p.some(p=>Math.hypot(p[0]-ilyushin.p[0],p[1]-ilyushin.p[1])<60))){
    if(!['footway','path','pedestrian'].includes(r.type))continue
    for(let i=1;i<r.p.length;i++)for(let k=0;k<=10;k++){
      const a=r.p[i-1],b=r.p[i],q:Point=[a[0]+(b[0]-a[0])*k/10,a[1]+(b[1]-a[1])*k/10]
      if(Math.hypot(q[0]-ilyushin.p[0],q[1]-ilyushin.p[1])<60)assert.ok(!obstacle(...q,.3),`${r.id} blocked`)
    }
  }
})

test('no tree is planted under the Il-18',()=>{
  const c=Math.cos(ilyushin.yaw),n=Math.sin(ilyushin.yaw)
  const at=(u:number,v:number):Point=>[ilyushin.p[0]+u*c+v*n,ilyushin.p[1]-u*n+v*c]
  for(let u=-17;u<=17;u++)assert.ok(clearParkPlanting(...at(u,0)),'fuselage '+u)
  for(let v=-18;v<=18;v++)assert.ok(clearParkPlanting(...at(0,v)),'wing '+v)
  assert.ok(!planeClear(ilyushin.p[0],ilyushin.p[1]-40))
})

test('west hill approach has level paving at every step and a continuous walk through the arch',()=>{
  const path=world.city.roads.find(r=>r.id===1158144379)!
  const [a,b]=path.p,d=Math.hypot(b[0]-a[0],b[1]-a[1])
  const u=(b[0]-a[0])/d,v=(b[1]-a[1])/d
  const sample=(t:number,side=0)=>world.ground(b[0]-t*u+side*v,b[1]-t*v-side*u)
  let changes=0,flat=0,last=sample(10)
  for(let i=1;i<=200;i++){
    const t=10-i*.05,h=sample(t)
    assert.ok(Math.abs(h-last)<.23,'large drop at '+t)
    if(t>2&&t<9){
      if(h===last)flat++
      if(h-last>.04)changes++
      assert.ok(Math.abs(sample(t,.62)-sample(t,-.62))<.012,'uneven step at '+t)
    }
    last=h
  }
  assert.ok(changes>=7&&flat>100,'missing steps on the western spur')
})
