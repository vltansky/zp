import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City,Point} from '../src/types.ts'
import {distance,key,nearest} from '../src/geography.ts'
import {benchAngle,seatShape,seatBlocks} from '../src/benchPlan.ts'

test('mapped furniture survives the PBF conversion without losing negative tags',()=>{
  const {items}:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const rows=items.filter(r=>r.type==='bench')
  assert.equal(new Set(rows.map(r=>r.node)).size,212)
  assert.equal(rows.filter(r=>r.seat?.backrest===false).length,31)
  assert.equal(rows.filter(r=>r.seat?.bin).length,15)
  assert.equal(rows.filter(r=>r.seat?.seats).length,22)
})

test('a bench faces a nearby walk, independently of the way direction',()=>{
  const a:Point=[-3,-2],b:Point=[3,-2]
  for(const [from,to] of [[a,b],[b,a]]){
    const angle=benchAngle([0,0],[{a:from,b:to,r:{type:'footway'}}],Math.PI/2)
    assert.ok(Math.cos(angle)<-.99)
  }
  assert.equal(benchAngle([0,0],[{a,b,r:{type:'tram'}}],.8),.8)
})

test('backless seating can have arms and takes only the mapped width',()=>{
  const shape=seatShape({backrest:false,armrest:true,seats:3})
  assert.equal(shape.back,false)
  assert.ok(shape.arms)
  assert.equal(shape.length,1.5)
  const blocks=seatBlocks([12,8],Math.PI/2,shape.length)
  const close=(x:number,z:number)=>blocks.some(([a,b,r])=>Math.hypot(a-x,b-z)<r+.16)
  assert.ok(close(12,7.28)&&close(12,8)&&close(12,8.72))
  assert.ok(!close(12.65,8)&&!close(12,9.14))
})

test('a long seat crossing into an adjacent tile stays solid across the seam',async()=>{
  const {overlapsBlock}=await import('../src/blockContact.ts')
  const blocks=seatBlocks([127.52,-.27],0,2)
  const pages=new Map([[key(0,-1),{blocks}]])
  assert.ok(overlapsBlock(pages,128.37,.05,.24))
  assert.ok(!overlapsBlock(pages,128.37,1.2,.24))
})

test('husks lie in a small drift in front of two thirds of the city benches, the same on every visit',async()=>{
  const {husks}=await import('../src/benchPlan.ts')
  const {items}:City=JSON.parse(readFileSync('data/city.json','utf8'))
  const rows=items.filter(r=>r.type==='bench')
  let empty=0
  for(const r of rows){
    // street.ts seeds a mapped bench with its node id, as drawBench does.
    const seed=r.node,{length}=seatShape(r.seat)
    const list=husks(seed,length)
    assert.deepEqual(husks(seed,length),list)
    if(!list.length){empty++;continue}
    assert.ok(list.length>=14&&list.length<=62,String(r.node))
    for(const [u,v] of list){
      assert.ok(Math.abs(u)<=length/2+.55,`${r.node}: ${u}`)
      // Clear of the backrest (-0.24 m) and within a stride of the seat.
      assert.ok(v>.04&&v<.8,`${r.node}: ${v}`)
    }
  }
  assert.ok(empty>rows.length*.2&&empty<rows.length*.45,`${empty} of ${rows.length} benches clean`)
})

test('no bench is placed to stare at a house (#194)',async()=>{
  const {World}=await import('../src/geography.ts')
  const {streetFittings}=await import('../src/streetFittings.ts')
  const {facesHouse,offset}=await import('../src/benchPlan.ts')
  const w=new World(JSON.parse(readFileSync('data/city.json','utf8')))
  const wall=(x:number,z:number,r:number)=>w.wall(x,z,r,undefined,false,undefined,false)
  for(const c of [...w.cells.values()])for(const f of streetFittings(w,c))
    if(f.kind==='seat'&&f.yardWalk!==undefined)assert.ok(!facesHouse(wall,f.x,f.z,-f.angle),`${f.x},${f.z}`)
  // With no walk near, a mapped seat turns its back to the house.
  const north=(_x:number,z:number)=>z<-3
  assert.ok(Math.cos(benchAngle([0,0],[],Math.PI,north))>.99)
  assert.ok(Math.cos(benchAngle([0,0],[],0,north))>.99)
  // Pairs by the doors of Жаботинського, 3 and 3-А look across the way in.
  const pairs=w.city.items.filter(i=>i.type==='bench'&&i.angle!==undefined&&i.p[0]>0&&i.p[0]<60&&i.p[1]>-245&&i.p[1]< -205)
  assert.equal(pairs.length,7)
  for(const {p,angle} of pairs){
    assert.ok(!facesHouse(wall,...p,angle!))
    for(const t of [-.7,0,.7]){
      const q=offset(p,angle!,t)
      assert.ok(!wall(...q,.4)&&!w.near(...q).edges.some(e=>distance(q,nearest(...q,e.a,e.b))<e.r.w/2+.25),String(p))
    }
  }
})
