import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,isDrive,nearest,size} from '../src/geography.ts'
import {curbTrade,stallSize} from '../src/curbPlan.ts'
import {columns,litterOf,planLitter} from '../src/litterPlan.ts'
import {surveyWith} from './surveyWith.ts'

const world=surveyWith('details','signals','trees').world
const cells=[...world.cells.values()]
const trade=cells.map(c=>curbTrade(world,c))
const stalls=trade.flatMap(t=>t.stalls),posts=trade.flatMap(t=>t.posts)
const roadGap=(x:number,z:number)=>Math.min(...world.near(x,z).edges.filter(e=>isDrive(e.r)&&!e.r.bridge)
  .map(e=>distance([x,z],nearest(x,z,e.a,e.b))-e.r.w/2))

test('pavement sellers across the city keep off roads, walls and water',()=>{
  assert.ok(stalls.length>60&&stalls.length<160,'stalls '+stalls.length)
  for(const s of stalls){
    assert.ok(roadGap(s.x,s.z)>.3,`on a road ${s.x},${s.z}`)
    assert.ok(!world.wall(s.x,s.z,.3)&&!world.wet(s.x,s.z))
    assert.ok(!stalls.some(o=>o!==s&&Math.hypot(o.x-s.x,o.z-s.z)<stallSize.width),`stalls overlap ${s.x},${s.z}`)
  }
})

test('nobody trades on площа Поляка by the stop (#193)',()=>{
  assert.ok(!stalls.some(s=>Math.hypot(s.x-157,s.z+395)<60))
})

test('every seller stands behind the goods and faces the buyers',()=>{
  const sellers=posts.filter(p=>p.stall)
  assert.equal(sellers.length,stalls.length)
  assert.equal(new Set(posts.map(p=>p.seed)).size,posts.length,'a repeated seed hides a person')
  for(const p of sellers){
    const dx=p.stall!.x-p.x,dz=p.stall!.z-p.z,d=Math.hypot(dx,dz)
    assert.ok(d>.6&&d<1)
    assert.ok((dx*Math.sin(p.heading)+dz*Math.cos(p.heading))/d>.99)
  }
  for(const p of posts)assert.ok(roadGap(p.x,p.z)>0&&!world.wall(p.x,p.z,.3))
})

test('litter stays in its cell and leaves the carriageway clean',()=>{
  let pieces=0
  // Cover every cell with mapped street furniture/details plus a deterministic
  // stride across the remaining 25,000+ road/yard cells.
  const sampled=cells.filter((c,i)=>c.details.length>0||i%12===0)
  for(const c of sampled){
    for(const _ of planLitter(world,c));
    const plan=litterOf(c)!
    assert.equal(plan.length%columns,0)
    for(let k=0;k<plan.length;k+=columns){
      const x=plan[k],z=plan[k+2]
      pieces++
      assert.ok(x>=c.i*size-.01&&x<=(c.i+1)*size+.01&&z>=c.j*size-.01&&z<=(c.j+1)*size+.01)
      assert.ok(plan[k+5]>=0&&plan[k+5]<16)
      assert.ok(Math.abs(plan[k+6])<=.5&&Math.abs(plan[k+7])<=.5,`litter spans two floors at ${x},${z}`)
      // The gutter strip is half a metre wide.
      if(k%(columns*7)===0)assert.ok(roadGap(x,z)>-.55,`litter on the road ${x},${z}`)
    }
  }
  assert.ok(pieces>1000)
})
