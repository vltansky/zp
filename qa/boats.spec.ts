import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {damExclusion,damGap,Waterway} from '../src/waterway.ts'
import {boatRoutes,current,hulls,obstruction,period,station} from '../src/boatRoutes.ts'
import {Boats,follow,onDuty,swell} from '../src/boats.ts'
import {boatShape} from '../src/boatModel.ts'
import {Motorboat} from '../src/boating.ts'
import type {Point} from '../src/types.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const water=new Waterway(w),routes=boatRoutes()

test('every hull on every route stays afloat, clear of banks, piers, bridges and the dam',()=>{
  for(const r of routes){
    assert.equal(obstruction(water,r),undefined,r.id)
    const pool=water.level(...r.track.at(0))!
    for(let s=0;s<=r.track.length;s+=5){
      const [x,z]=r.track.at(s)
      assert.ok(damGap(x,z)>damExclusion,r.id+' at the dam, '+s)
      assert.ok(Math.abs(w.height(x,z)-pool)<1,r.id+' changes pool at '+s)
    }
  }
})

test('routes keep to their own lanes and never turn tighter than the hull allows',()=>{
  for(const [i,a] of routes.entries()){
    const need=hulls[a.kind].length*.62
    for(let s=12;s<a.track.length-12;s+=6){
      const [p,q,r]=[-10,0,10].map(d=>a.track.at(s+d))
      const turn=Math.atan2(r[1]-q[1],r[0]-q[0])-Math.atan2(q[1]-p[1],q[0]-p[0])
      const radius=10/Math.max(1e-6,Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn))))
      assert.ok(radius>Math.max(12,need),a.id+' turns in '+radius.toFixed(1)+' m at '+s)
    }
    for(const b of routes.slice(i+1)){
      // Two hulls abreast plus a boat length of water between them.
      const gap=hulls[a.kind].beam+hulls[b.kind].beam+20
      for(let s=0;s<a.track.length;s+=12){
        const [x,z]=a.track.at(s)
        for(const [u,v] of b.track.points)assert.ok(Math.hypot(u-x,v-z)>gap,a.id+' meets '+b.id+' at '+Math.round(x)+','+Math.round(z))
      }
    }
  }
})

test('boats of one route never close on each other, and positions repeat with the clock',()=>{
  const fleet=new Boats(water)
  for(const r of routes){
    const own=fleet.boats.filter(b=>b.route===r),T=period(r)
    assert.equal(own.length,r.boats)
    for(let t=1;t<T;t+=T/60){
      for(const b of own)follow(b,t)
      const afloat=own.filter(b=>!b.out)
      for(const [i,a] of afloat.entries())for(const b of afloat.slice(i+1))
      {
        // Opposite lanes pass abreast, so compare hull outlines, not centres.
        const {length,beam}=hulls[r.kind]
        for(let k=-length;k<=length;k+=length/4){
          const dx=a.x+Math.sin(a.yaw)*k-b.x,dz=a.z-Math.cos(a.yaw)*k-b.z,u=Math.sin(b.yaw),v=-Math.cos(b.yaw)
          const along=Math.max(-length,Math.min(length,dx*u+dz*v))
          assert.ok(Math.hypot(dx-u*along,dz-v*along)>2*beam+6,r.id+' at '+t)
        }
      }
      const before=station(r,0,t),after=station(r,0,t+T)
      assert.ok(before===undefined?after===undefined:Math.abs(before-after!)<1e-3)
    }
  }
  fleet.dispose()
})

test('nobody appears or vanishes close by, and the schedule follows the hour',()=>{
  const fleet=new Boats(water),noon={hour:13,weather:'Clear'}
  fleet.update(-900,1500,100,noon)
  assert.ok(fleet.boats.filter(b=>b.shown).length>=18)
  const close=fleet.boats.find(b=>b.shown&&b.route.kind==='motorboat')!
  fleet.update(close.x+40,close.z,100,noon)
  fleet.update(close.x+42,close.z,100.1,{hour:2,weather:'Clear'})
  assert.ok(close.shown,'left in plain sight')
  fleet.update(close.x+4000,close.z,100.2,{hour:2,weather:'Clear'})
  assert.ok(fleet.boats.every(b=>b.route.kind==='barge'||!b.shown))
  assert.ok(onDuty('barge',0,2,'Rain')&&!onDuty('launch',0,23,'Clear')&&!onDuty('launch',0,12,'Mist'))
  const barge=fleet.boats.find(b=>b.shown)!
  assert.equal(fleet.at(barge.x,barge.z,.5),barge)
  assert.equal(fleet.at(barge.x+60,barge.z+60,.5),undefined)
  fleet.dispose()
})

test('the lower river flows away from the dam and the bobbing stays gentle',()=>{
  const out:Point=[0,0]
  current(-1300,1253,14.5,out)
  assert.ok(out[1]>.2&&Math.hypot(...out)<.6)
  current(-900,-3300,48.5,out)
  assert.ok(Math.hypot(...out)<.1)
  const s={y:0,pitch:0,roll:0}
  for(let t=0;t<60;t+=.1){
    swell(t*3,t*5,t,4.7,2,s)
    assert.ok(Math.abs(s.y)<.12&&Math.abs(s.pitch)<.06&&Math.abs(s.roll)<.07)
  }
})

test('boat meshes are finite, sit in the water and get cheaper with distance',()=>{
  const count=(s:ReturnType<typeof boatShape>)=>(s.paint.attributes.position.count+s.trim.attributes.position.count)/3
  for(const kind of ['launch','barge','motorboat'] as const){
    const near=boatShape(kind),far=boatShape(kind,true),{length,beam}=hulls[kind]
    assert.ok(count(near)<24000&&count(far)<420,kind+' '+count(near)+' '+count(far))
    for(const g of [near.paint,near.trim,far.paint,far.trim]){
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
      g.computeBoundingBox()
    }
    const b=near.paint.boundingBox!
    assert.ok(b.min.y<.4&&b.max.x-b.min.x>length*1.7&&b.max.x-b.min.x<length*2.15&&b.max.z<=beam+.2)
  }
})

const steps=[20,30,60,120]
function run(hz:number,seconds:number,helm:(t:number)=>{f:number;s:number},start:[number,number,number]=[1200,2950,1.87],rain=false){
  const b=new Motorboat(water)
  b.place(...start)
  for(let i=0;i<seconds*hz;i++)b.tick(1/hz,helm(i/hz),rain)
  return b
}
test('the runabout handles the same from 20 to 120 frames a second',()=>{
  // Change the helm on whole twentieths, which every rate can hit exactly.
  const helm=(t:number)=>({f:t<8?1:.4,s:t+1e-9<4?0:t+1e-9<7?.7:-.3})
  const runs=steps.map(hz=>run(hz,14,helm))
  for(const b of runs){
    assert.ok(Math.hypot(b.x-runs[3].x,b.z-runs[3].z)<.05,'drifted '+Math.hypot(b.x-runs[3].x,b.z-runs[3].z))
    assert.ok(Math.abs(b.yaw-runs[3].yaw)<.01)
  }
})
test('throttle, reverse, helm, rain and coasting behave like a small outboard',()=>{
  const fast=run(60,25,()=>({f:1,s:0}))
  assert.ok(fast.speed>10&&fast.speed<11.6,String(fast.speed))
  assert.ok(run(60,25,()=>({f:1,s:0}),undefined,true).speed<fast.speed-.8)
  const back=run(60,10,()=>({f:-1,s:0}))
  assert.ok(back.speed<-1.5&&back.speed> -6)
  assert.ok(run(60,3,t=>({f:1,s:t<.5?0:1})).yaw>1.87+.5)
  const coast=run(60,40,t=>({f:t<8?1:0,s:0}))
  assert.ok(Math.abs(coast.speed)<1&&!coast.moored)
  // A tied boat ignores the current until the first touch of throttle.
  const tied=run(60,20,()=>({f:0,s:1}))
  assert.deepEqual([tied.x,tied.z,tied.yaw],[1200,2950,1.87])
})
test('the runabout never leaves the water, enters a pier or reaches the dam',()=>{
  // Full throttle from many places in all directions, with a wandering helm.
  const starts:[number,number][]=[[-749,1717],[-1850,480],[-3600,-1268],[-4470,1862],[-900,-2600],[4250,5530],[-1700,560],[-1980,-1700],[3890,7100]]
  let hits=0
  for(const [i,[x,z]] of starts.entries())for(let a=0;a<6;a++){
    const b=new Motorboat(water)
    b.place(x,z,a*Math.PI/3)
    if(!b.clear(x,z,b.yaw))continue
    for(let k=0;k<20*20;k++){
      b.tick(.05,{f:1,s:Math.sin(k*.013+i+a)*.8})
      assert.ok(b.clear(b.x,b.z,b.yaw),'aground at '+Math.round(b.x)+','+Math.round(b.z))
      assert.ok(damGap(b.x,b.z)>damExclusion-2)
    }
    if(b.hit>0)hits++
  }
  assert.ok(hits>5,'no contact was exercised')
})
