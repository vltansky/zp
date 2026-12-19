import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import {yardPlan} from '../src/yardPlan.ts'
import {garageFronts} from '../src/garageFronts.ts'
import {yardTree} from '../src/doorPlan.ts'

test('garden fixtures keep walks and service lanes open after page rebuilds',()=>{
  const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  const sites=[]
  for(const c of [...w.cells.values()]){
    const plan=yardPlan(w,c)
    assert.deepEqual(plan,yardPlan(w,c))
    for(const s of plan){
      const {x,z}=s
      assert.equal(w.near(x,z),c)
      assert.ok(!w.wall(x,z,1.8)&&!w.wet(x,z))
      assert.ok(!sites.some(p=>Math.hypot(x-p.x,z-p.z)<3.9))
      assert.ok(!c.walks.some(o=>o.to&&distance([x,z],nearest(x,z,o.p,o.to))<3))
      assert.ok(!c.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+2))
      sites.push(s)
    }
  }
  for(const kind of ['line','bins','rack']){
    const count=sites.filter(s=>s.kind===kind).length
    console.log(kind,count)
    assert.ok(count>30)
  }
  // Carpet racks reach the avenue-home yards near Sobornyi, not only the outskirts.
  assert.ok(sites.filter(s=>s.kind==='rack'&&yardTree(w,s.x,s.z)).length>40)
})
test('one shallow garage row has one facade, deep rows can open both ways',()=>{
  const row=d=>[[0,0],[0,d],[21,d],[21,0]]
  assert.equal(garageFronts(row(6)).size,1)
  assert.equal(garageFronts(row(12)).size,2)
  assert.equal(garageFronts(row(6),()=>true).size,0)
})

test('steel leaves sit in front of the 56 mm basement trim',async()=>{
  const {garageDoors}=await import('../src/garageFronts.ts')
  const depths=[]
  garageDoors({x:0,z:0,u:1,v:0,length:3,box(){},panel(_x,_y,_w,_h,depth){depths.push(depth)}},1,3,()=>0,1)
  assert.equal(depths.length,2)
  assert.ok(depths.every(d=>d>.056))
})
