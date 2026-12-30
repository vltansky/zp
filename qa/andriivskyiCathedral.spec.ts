import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import type {Building,Point} from '../src/types.ts'
import {bellTowerId,cathedralFloor,cathedralId,cathedralStairs} from '../src/places/entrances/andriivskyiCathedral.ts'
// @ts-expect-error untyped QA helper
import {importSource} from './mount.mjs'
import {surveyWorld} from './surveyWorld.ts'

const {world}=surveyWorld
const {places,batches}=await importSource(`
  export * as places from './src/places/index.ts'
  export {batches} from './src/masonry.ts'`)
const hooks=new Map((Object.values(places) as any[]).flatMap(p=>[...(p.buildings??[])]))
const find=(id:number)=>world.city.buildings.find(b=>b.id===id) as Building
const draw=(building:Building,lod:0|1|2)=>{
  const b=batches()
  assert.equal(hooks.get(building.id)?.replace?.({b,building,elevation:world.height,lod}),true,`${building.id} has its own model`)
  return (Object.values(b) as any[]).flatMap(x=>x?.positions?[...x.positions] as number[]:[])
}
const top=(v:number[])=>{let m=-Infinity;for(let i=1;i<v.length;i+=3)m=Math.max(m,v[i]);return m}
const centre=(p:Point[]):Point=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length]

test('the cathedral has domes and its free bell tower stands level with them',()=>{
  const heights=[cathedralId,bellTowerId].map(id=>{
    const building=find(id),ground=building.p.reduce((s,q)=>s+world.height(...q),0)/building.p.length
    return top(draw(building,0))-ground
  })
  for(const h of heights)assert.ok(h>26&&h<30,String(heights))
})

test('the silhouette survives distance while detail is shed',()=>{
  for(const id of [cathedralId,bellTowerId]){
    const all=([0,1,2] as const).map(lod=>draw(find(id),lod))
    const [near,mid,far]=all.map(v=>v.length)
    assert.ok(near>mid&&mid>far&&far>0,`${id} ${near} ${mid} ${far}`)
    for(const v of all)assert.ok(Math.abs(top(v)-top(all[0]))<.3)
    for(const v of all)assert.ok(v.every(Number.isFinite))
  }
})

test('the model does not depend on where the outline starts or how it winds',()=>{
  for(const id of [cathedralId,bellTowerId]){
    const b=find(id),base=draw(b,2)
    for(const p of [b.p.slice().reverse(),[...b.p.slice(3),...b.p.slice(0,3)]]){
      const v=draw({...b,p},2)
      assert.equal(v.length,base.length)
      assert.ok(Math.abs(top(v)-top(base))<.05)
    }
  }
})

test('walls block the player and nothing but steps and eaves leaves the outline',()=>{
  for(const id of [cathedralId,bellTowerId]){
    const {p}=find(id),v=draw(find(id),0),d=(x:number,z:number)=>Math.min(...p.map((a,i)=>{
      const b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1]
      const k=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
      return Math.hypot(x-a[0]-dx*k,z-a[1]-dz*k)
    }))
    const inside=(x:number,z:number)=>p.reduce((s,a,i)=>{
      const b=p[(i+1)%p.length]
      return a[1]>z!==b[1]>z&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]?!s:s
    },false)
    const floor=cathedralFloor(p,world.height)
    for(let i=0;i<v.length;i+=3){
      const low=v[i+1]<=floor+.01
      assert.ok(inside(v[i],v[i+2])||d(v[i],v[i+2])<(low?3.8:1),`${id} ${v.slice(i,i+3)}`)
    }
    assert.ok(world.wall(...centre(p),.3),String(id))
  }
})

test('every flight climbs from the ground to the drawn floor in walkable steps',()=>{
  const b=find(cathedralId),floor=cathedralFloor(b.p,world.height),stairs=cathedralStairs(b)
  assert.equal(stairs.length,6)
  const c=centre(b.p)
  for(const s of stairs){
    const a=b.p[(s.edge+1)%b.p.length],e=b.p[s.edge],l=Math.hypot(e[0]-a[0],e[1]-a[1])
    const u:Point=[(e[0]-a[0])/l,(e[1]-a[1])/l],m:Point=[a[0]+u[0]*l*s.center,a[1]+u[1]*l*s.center]
    let n:Point=[-u[1],u[0]]
    if(world.wall(m[0]+n[0]*.5,m[1]+n[1]*.5,.1))n=[-n[0],-n[1]]
    const y=(d:number)=>world.ground(m[0]+n[0]*d,m[1]+n[1]*d)
    assert.ok(Math.abs(y(.4)-floor)<.03,`${m} lands at ${y(.4)}, floor ${floor}, from ${c}`)
    for(let d=6;d>.4;d-=.05)assert.ok(Math.abs(y(d-.05)-y(d))<.24,`${m} jumps at ${d}`)
  }
})

test('the story sign in front of the west portico stays reachable',()=>{
  assert.ok(!world.wall(6613,2643.8,.4))
})

test('no roof crosses the round lunettes of the bell tower',()=>{
  const {p}=find(bellTowerId),b=batches()
  hooks.get(bellTowerId).replace({b,building:find(bellTowerId),elevation:world.height,lod:0})
  const g=p.reduce((s,q)=>s+world.height(...q),0)/4,c=centre(p)
  // The side of the outline closest to due south gives the front the painting faces.
  let n:Point=[0,0]
  for(const [i,a] of p.entries()){
    const e=p[(i+1)%4],l=Math.hypot(e[0]-a[0],e[1]-a[1]),m:Point=[(a[0]+e[0])/2-c[0],(a[1]+e[1])/2-c[1]]
    let q:Point=[-(e[1]-a[1])/l,(e[0]-a[0])/l]
    if(q[0]*m[0]+q[1]*m[1]<0)q=[-q[0],-q[1]]
    if(q[1]>n[1])n=q
  }
  const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide}))
  mesh.geometry.setAttribute('position',new T.Float32BufferAttribute([...b.plain.positions],3))
  mesh.geometry.setIndex([...b.plain.indices])
  for(let y=8.05;y<9.9;y+=.02){
    const ray=new T.Raycaster(new T.Vector3(c[0]+n[0]*9,g+y,c[1]+n[1]*9),new T.Vector3(-n[0],0,-n[1]))
    const hit=ray.intersectObject(mesh)[0]
    assert.ok(hit&&hit.distance>5.5,`roof in front of the lunette at ${y}: ${hit?.distance}`)
  }
})
