import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {World,distance,nearest} from '../src/geography.ts'
import {cityPayload} from '../cityPayload.mjs'
import {gunzipSync} from 'node:zlib'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString())
const w=new World(city)

test('garden samples retain a single plant owner and a soil halo across streaming seams',()=>{
  const samples=city.trees?.gardens??[]
  assert.ok(samples.length>1000)
  const keys=new Set()
  for(const patch of samples){
    const [x,z]=patch,id=x+','+z
    assert.ok(!keys.has(id))
    keys.add(id)
    assert.ok(Math.hypot(x,z+144)>=145)
    assert.ok(w.near(x,z).gardens?.includes(patch))
    for(const delta of [-3,3])for(const dz of [-3,3])assert.ok(w.near(x+delta,z+dz).gardens?.includes(patch))
    for(const d of w.near(x,z).walks)if(d.to)assert.ok(distance([x,z],nearest(x,z,d.p,d.to))>=1.93)
    for(const e of w.near(x,z).edges)assert.ok(distance([x,z],nearest(x,z,e.a,e.b))>=e.r.w/2+1.08)
  }
})

test('photographed low garden rails have continuous collision and keep every entrance open',()=>{
  const ids=new Set<number>()
  for(const c of w.cells.values())for(const r of c.details){
    if(r.fenceType!=='garden'||!r.id.startsWith('garden/'))continue
    ids.add(Number(r.id.split('/')[1]))
    const [a,b]=r.p
    for(let i=0;i<=20;i++){
      const x=a[0]+(b[0]-a[0])*i/20,z=a[1]+(b[1]-a[1])*i/20
      assert.ok(w.wall(x,z,.05))
      for(const d of w.near(x,z).walks)if(d.to){
        const p=nearest(x,z,d.p,d.to)
        assert.ok(distance([x,z],p)>1.3)
        // The nearest point on a distant path may be the building wall.
        // Only the open length alongside the actual rail has to admit a walker.
        if(distance([x,z],p)<6&&distance(p,d.p)>.65)assert.ok(!w.wall(...p,.34))
      }
    }
  }
  assert.deepEqual(ids,new Set([114432041,52500958]))
})

test('broad crowns require summer vegetation and space between separate trees',()=>{
  const read=(name:string)=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url),'utf8'))
  const original:number[][]=read('yardTrees'),crowns:number[][]=read('frontGardens').crowns
  assert.ok(crowns.length>0)
  for(const [i,[x,z,h,old,green,,way]] of crowns.entries()){
    assert.ok(h>=11&&old>=(way===114432041?4:6)&&green>=9)
    assert.ok(Math.hypot(x,z+144)>=135)
    assert.ok(original.every(([u,v])=>Math.hypot(x-u,z-v)>=10))
    assert.ok(crowns.slice(0,i).every(([u,v])=>Math.hypot(x-u,z-v)>=14))
  }
})

test('existing entry cameras stay walkable without teleport fallback',()=>{
  const views=JSON.parse(readFileSync(new URL('entryViews.json',import.meta.url),'utf8'))
  for(const {x,z,id} of views)assert.ok(!w.wall(x,z,.32),id)
})
