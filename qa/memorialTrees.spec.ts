import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import type {Batch,Blocker} from '../src/street.ts'
import {dedication,memorialTrees} from '../src/memorialTrees.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const all=[...w.cells.values()].flatMap(c=>memorialTrees(w,c))

test('Tarasov rowans belong to a single page each and leave the transverse walks open',()=>{
  assert.equal(all.length,30)
  for(const t of all){
    const c=w.near(t.x,t.z)
    assert.ok(memorialTrees(w,c).includes(t))
    for(const e of c.edges)assert.ok(distance([t.x,t.z],nearest(t.x,t.z,e.a,e.b))>e.r.w/2+.9)
    for(const other of all)if(t!==other)assert.ok(Math.hypot(other.x-t.x,other.z-t.z)>3)
  }
})

test('Each rowan plaque faces its own longitudinal walk and its fasteners stay on the board',()=>{
  for(const t of all){
    // A transverse shortcut can be closer than the walk along the row.
    const walk=w.city.roads.find(r=>r.id===(t.side<0?89948284:89948272))
    assert.ok(walk)
    const parts:Parameters<Batch['block']>[]=[]
    const blocks:Blocker[]=[]
    dedication({block(...args:Parameters<Batch['block']>){parts.push(args)}} as unknown as Batch,blocks,t,0)
    const board=parts.find(p=>p[3]===.42)
    assert.ok(board)
    const [x,,z,width,,,,yaw=0]=board
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    const stops=walk.p.slice(1).map((b,i)=>nearest(x,z,walk.p[i],b))
    const q=stops.reduce((a,b)=>distance([x,z],a)<distance([x,z],b)?a:b)
    const gap=distance([x,z],q)
    const post=blocks.find(([u,v])=>u===x&&v===z)
    assert.ok(post&&gap>walk.w/2+.32+post[2])
    assert.ok(((q[0]-x)*dx+(q[1]-z)*dz)/gap>.99,'plaque faces way '+walk.id)
    for(const side of [-1,1]){
      const u=q[0]-x+side*4*dz,v=q[1]-z-side*4*dx
      assert.ok((u*dx+v*dz)/Math.hypot(u,v)>.75)
    }
    const pins=parts.filter(p=>p[3]===.016)
    assert.equal(pins.length,2)
    for(const [u,,v] of pins){
      assert.ok(Math.abs((u-x)*dx+(v-z)*dz)<.001)
      assert.ok(Math.abs((u-x)*dz-(v-z)*dx)<width/2)
    }
  }
})
