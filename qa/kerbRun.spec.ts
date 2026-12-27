import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {distance,isDrive,type Edge} from '../src/geography.ts'
import type {City,Point,Road} from '../src/types.ts'
import {looseRoad,wheelOffsets} from '../src/roadFinish.ts'
import {kerbRun,kerbStones,lanePath} from '../src/kerbRun.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
function edges(r:Road){
  return r.p.slice(1).map((b,i):Edge=>({r,a:r.p[i],b,len:distance(r.p[i],b),start:0,total:0})).filter(e=>e.len>=.01)
}

test('Pivkolo kerbs meet on each bank without extending beyond the projected corner',()=>{
  const road=city.roads.find(r=>r.id===186885373)!
  const list=edges(road)
  for(const side of [-1,1]){
    let checked=0
    for(const [i,e] of list.entries()){
      const run=kerbRun(e,side)
      if(i>0)assert.deepEqual(kerbRun(list[i-1],side).b,run.a)
      if(e.len<7||e.len>9)continue
      for(const p of [run.a,run.b]){
        const cross=((p[1]-e.a[1])*(e.b[0]-e.a[0])-(p[0]-e.a[0])*(e.b[1]-e.a[1]))/e.len
        assert.ok(Math.abs(cross-side*(road.w/2+.11))<.001)
      }
      checked++
    }
    assert.ok(checked>=4)
  }
})

test('short links, tight corners and closing vertices never flip or stretch a kerb',()=>{
  const square:Point[]=[[0,0],[29,0],[29,29],[0,29],[0,0]]
  const roads:Road[]=[...city.roads.filter(r=>!r.bridge&&isDrive(r)&&r.w>=5.4&&!looseRoad(r)),
    {type:'residential',w:6,id:-1,p:square}]
  for(const r of roads)for(const side of [-1,1]){
    let last:Point|undefined
    for(const e of edges(r)){
      const {a,b,length,count}=kerbRun(e,side)
      if(last)assert.deepEqual(a,last)
      if(r.id===-1&&e.a===r.p[0])assert.deepEqual(a,kerbRun(edges(r).at(-1)!,side).b)
      assert.ok((b[0]-a[0])*(e.b[0]-e.a[0])+(b[1]-a[1])*(e.b[1]-e.a[1])>0,'reversed '+r.id)
      assert.ok(Number.isFinite(length)&&count>=1&&length/count<3.76)
      assert.ok(distance(a,e.a)<r.w*.84,'excess mitre '+r.id)
      last=b
    }
  }
})

test('the full width of a kerb stays outside the lane even on long approaches to tight bends',()=>{
  for(const r of city.roads.filter(r=>!r.bridge&&isDrive(r)&&r.w>=5.4&&!looseRoad(r))){
    for(const e of edges(r)){
      let metres=0
      for(const {x,z,dx,dz,span} of kerbStones(e)){
        assert.ok(span>.005)
        metres+=span
        for(const k of [-.5,.5]){
          const gap=Math.abs((x+dx*k-e.a[0])*(e.b[1]-e.a[1])-(z+dz*k-e.a[1])*(e.b[0]-e.a[0]))/e.len-r.w/2
          assert.ok(gap>=.095,'kerb protrudes into '+r.id)
        }
      }
      assert.ok(metres>=2*e.len-4*r.w,'approach missing on '+r.id)
    }
  }
})

test('lane and tyre offsets follow both banks through unequal legs and repeated nodes',()=>{
  const r:Road={id:4,type:'primary',w:10,p:[[0,0],[90,0],[90,0],[90,15]]}
  for(const k of [-2,.77,2]){
    assert.deepEqual(lanePath(r,k),[[0,-k],[90+k,-k],[90+k,-k],[90+k,15]])
  }
  const loop:Road={...r,p:[[0,0],[35,0],[35,20],[0,20],[0,0]]}
  const stripe=lanePath(loop,2)
  assert.deepEqual(stripe[0],stripe.at(-1))
  assert.deepEqual(stripe[0],[-2,-2])
})

test('wheel paths stay forward and hold lateral clearance through city bends',()=>{
  let vertices=0,clipped=0
  for(const r of city.roads)for(const shift of wheelOffsets(r)){
    const path=lanePath(r,shift)
    for(let i=1;i<path.length;i++){
      const a=r.p[i-1],b=r.p[i],c=r.p[i+1],len=distance(a,b)
      if(len<.01)continue
      const dx=b[0]-a[0],dz=b[1]-a[1]
      const along=(path[i][0]-path[i-1][0])*dx+(path[i][1]-path[i-1][1])*dz
      assert.ok(along>=0,`reversed or invalid wheel path on ${r.id}`)
      if(!c||distance(b,c)<.01)continue
      const across=(dz*(path[i][0]-b[0])-dx*(path[i][1]-b[1]))/len
      vertices++
      if(Math.abs(across-shift)>.10)clipped++
    }
  }
  // Tight corners deliberately narrow instead of folding back. On the
  // current map 274 of 69,160 samples exceed 10 cm, down from 3,234.
  assert.ok(clipped/vertices<.005,`${clipped} of ${vertices} tyre offsets clipped`)
})
