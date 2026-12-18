import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {AgentGrid} from '../src/agentGrid.ts'
import {World,random} from '../src/geography.ts'
import {Traffic,hits} from '../src/traffic.ts'
import {FootTraffic} from '../src/footTraffic.ts'
import type {City} from '../src/types.ts'

// Brute force reference: every agent whose cell overlaps the box.
function reference(xs:number[],zs:number[],cell:number,x0:number,z0:number,x1:number,z1:number){
  const out:number[]=[]
  for(let i=0;i<xs.length;i++){
    const i0=Math.floor(xs[i]/cell),j0=Math.floor(zs[i]/cell)
    if(i0>=Math.floor(x0/cell)&&i0<=Math.floor(x1/cell)&&j0>=Math.floor(z0/cell)&&j0<=Math.floor(z1/cell))out.push(i)
  }
  return out
}
// Hash collisions may add agents from other cells, never drop one. Results are sorted and unique.
function check(grid:AgentGrid,xs:number[],zs:number[],x0:number,z0:number,x1:number,z1:number){
  const out=new Int32Array(xs.length+1)
  const got=[...out.subarray(0,grid.query(x0,z0,x1,z1,out))]
  for(let k=1;k<got.length;k++)assert.ok(got[k-1]<got[k],'ascending and unique')
  for(const i of reference(xs,zs,grid.cell,x0,z0,x1,z1))assert.ok(got.includes(i),`missing ${i}`)
  return got
}

test('the grid finds agents in negative cells, on boundaries and shared cells',()=>{
  const grid=new AgentGrid(10,4)
  const xs=[-.001,0,9.999,10,-10,-10.001,5,5],zs=[-.001,0,9.999,10,-10,-10.001,5,5]
  xs.forEach((x,i)=>assert.equal(grid.add(x,zs[i]),i))
  assert.equal(grid.count,8)
  const origin=(i:number)=>Math.floor(xs[i]/10)===0&&Math.floor(zs[i]/10)===0
  // Grows past the initial capacity of four. A degenerate box is one cell.
  assert.deepEqual(check(grid,xs,zs,0,0,9.999,9.999).filter(origin),[1,2,6,7])
  assert.deepEqual(check(grid,xs,zs,5,5,5,5).filter(origin),[1,2,6,7])
  assert.deepEqual(reference(xs,zs,10,-10,-10,-.001,-.001),[0,4])
  check(grid,xs,zs,-10,-10,-.001,-.001)
  assert.ok(check(grid,xs,zs,-10.001,-10.001,-10.001,-10.001).includes(5))
})

test('moving across cells relinks, clearing empties every bucket',()=>{
  const grid=new AgentGrid(8,2,16)
  const xs=[1,2,3],zs=[1,2,3]
  for(let i=0;i<3;i++)grid.add(xs[i],zs[i])
  // Move the head, middle and tail of one bucket list across boundaries.
  for(const [i,x,z] of [[2,-1,1],[0,8,8],[1,7.99,-.01],[2,-1,1.5],[0,-17,-25]] as const){
    grid.move(i,x,z);xs[i]=x;zs[i]=z
    for(const [a,b] of [[-30,-30],[-1,-1],[0,0],[7.99,-1],[8,8]])check(grid,xs,zs,a,b,a+.5,b+.5)
    check(grid,xs,zs,-40,-40,40,40)
  }
  grid.clear()
  assert.equal(grid.count,0)
  const out=new Int32Array(4)
  assert.equal(grid.query(-40,-40,40,40,out),0)
  grid.add(100,100)
  assert.deepEqual([...out.subarray(0,grid.query(99,99,101,101,out))],[0])
})

test('random walks with a tiny table match a brute force scan',()=>{
  // Four buckets force collisions between distant cells.
  for(const buckets of [4,256]){
    const grid=new AgentGrid(24,8,buckets),rnd=random(buckets)
    const xs:number[]=[],zs:number[]=[]
    for(let i=0;i<60;i++){xs.push((rnd()-.5)*600);zs.push((rnd()-.5)*600);grid.add(xs[i],zs[i])}
    for(let step=0;step<400;step++){
      const i=Math.floor(rnd()*60)
      xs[i]+=(rnd()-.5)*40;zs[i]+=(rnd()-.5)*40
      grid.move(i,xs[i],zs[i])
      const x=(rnd()-.5)*600,z=(rnd()-.5)*600,r=rnd()*50
      const got=check(grid,xs,zs,x-r,z-r,x+r,z+r)
      if(buckets===256&&r<30)assert.ok(got.length<=xs.length)
    }
  }
})

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)
function run(steps:number){
  const traffic:Traffic=new Traffic(world,(x,z,r)=>foot.obstacle(x,z,r+.05))
  const foot:FootTraffic=new FootTraffic(world,(x,z,r)=>traffic.obstacle(x,z,r),()=>traffic.cars)
  const p={x:101.476375,z:-448.955029,yaw:2.266926,drive:false}
  traffic.reset(p);foot.reset(p)
  const trace:number[]=[]
  for(let i=0;i<steps;i++){
    traffic.frame(p,.04);foot.frame(p,.04)
    // Grid obstacle queries agree with a scan of every car.
    if(i%25===0)for(const w of foot.people){
      for(const r of [.3,1,2.5])assert.equal(traffic.obstacle(w.x,w.z,r),traffic.cars.some(c=>hits(c,w.x,w.z,r)))
    }
    if(i%50===0)for(const c of traffic.cars)trace.push(c.seed,c.x,c.z,c.speed)
  }
  return trace
}

test('a busy stop steps deterministically and the grid agrees with a full scan',()=>{
  const a=run(260),b=run(260)
  assert.ok(a.length>100)
  assert.deepEqual(a,b)
})

test('cars keep their spacing through a crowded junction',()=>{
  const traffic=new Traffic(world)
  const p={x:2448,z:1407,yaw:-.15,drive:false}
  traffic.reset(p)
  for(let i=0;i<300;i++){
    traffic.frame(p,.04)
    const cars=traffic.cars
    for(let a=0;a<cars.length;a++)for(let b=a+1;b<cars.length;b++){
      assert.ok(Math.hypot(cars[a].x-cars[b].x,cars[a].z-cars[b].z)>1.5,'two cars overlap')
    }
  }
})
