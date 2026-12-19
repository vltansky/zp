import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {World,inArea} from '../src/geography.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {fortressRing,wallRing,lateFortressPlayground,moundRise} from '../src/labourFortressPlan.ts'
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
