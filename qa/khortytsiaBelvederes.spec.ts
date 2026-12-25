import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cityPayload} from '../cityPayload.mjs'
import {World,distance,nearest} from '../src/geography.ts'
import type {Point} from '../src/types.ts'
import {cliff,cliffColumns,cliffLevels,lighthouse,mamay,oak,place,plan,pysanka,ring,ringLevel,steppe,steppeLevel} from '../src/khortytsia/plans/belvederes.ts'
import {at,axis,cheek,columns,legs,platforms,stairs,steps} from '../src/khortytsia/plans/belvederesStairs.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const walls:[Point,Point,number][]=[]
plan.barriers!((a,b,r)=>{walls.push([a,b,r])},w.city)
const gap=([x,z]:Point)=>Math.min(...walls.map(([a,b,r])=>distance([x,z],nearest(x,z,a,b))-r))

test("the Lovers' Stairs keep the 168 counted steps and stay above the slope",()=>{
  const {flights}=stairs(w.height)
  assert.equal(flights.reduce((s,f)=>s+f.count,0),steps)
  assert.equal(steps,168)
  for(const f of flights){
    const riser=(f.top-f.base)/f.count
    assert.ok(riser>.12&&riser<.17,`riser ${riser}`)
    assert.ok((f.foot-f.start)/f.count>.33,'tread')
    for(let s=f.landing+.1;s<f.foot;s+=.4)for(const d of [-cheek+.1,0,cheek-.1]){
      const p=at(legs[f.leg],s,d)
      assert.ok(w.ground(...p)>w.height(...p)-.05,`the slope covers ${p}`)
    }
  }
})

test('a walker can take the whole mapped flight without a jump or a wall',()=>{
  const road=w.city.roads.find(r=>r.id===226883155)!
  assert.deepEqual(road.p.at(-1),legs.at(-1)!.b)
  let y:number|undefined
  for(const leg of legs)for(let s=.2;s<distance(leg.a,leg.b);s+=.2){
    const p=at(leg,s),next=w.ground(...p)
    assert.ok(gap(p)>1,`blocked at ${p}`)
    if(y!==undefined)assert.ok(Math.abs(next-y)<.36,`jump ${next-y} at ${p}`)
    y=next
  }
  // The path of way 226883142 leaves the first landing through its gap.
  const path=w.city.roads.find(r=>r.id===226883142)!
  for(let i=1;i<path.p.length;i++)for(let t=0;t<=1;t+=.05){
    const [a,b]=[path.p[i-1],path.p[i]],p:Point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
    assert.ok(gap(p)>.45,`path closed at ${p}`)
  }
})

test('six rotunda columns leave the axis of the stairs open',()=>{
  assert.equal(columns.length,6)
  const [u,v]=axis(legs[2]),[x,z]=platforms[1].p
  for(const [a,b] of columns)assert.ok(Math.abs((b-z)*u-(a-x)*v)>1.2)
})

test('belvederes stand on dry ground with an open entrance and a floor above it',()=>{
  assert.equal(cliffColumns.length,8)
  const levels=cliffLevels(w.height)
  for(const [p,r,y] of [[cliff.p,2.2,levels.floor],[ring.p,2.1,ringLevel(w.height)],[steppe.p,4,steppeLevel(w.height)]] as const){
    for(let i=0;i<16;i++){
      const q:Point=[p[0]+r*Math.cos(i*Math.PI/8),p[1]+r*Math.sin(i*Math.PI/8)]
      assert.ok(!w.wet(...q),`wet ${q}`)
      assert.ok(w.height(...q)<y+.01)
      assert.ok(Math.abs(w.ground(...q)-y)<.01)
    }
    assert.ok(!w.wall(...p,r))
  }
  const ways:[(a:number,b:number)=>Point,number,number][]=[
    [place(cliff.p,cliff.yaw),0,-15],[place(ring.p,ring.yaw),0,9],[place(steppe.p,steppe.yaw),0,7]]
  for(const [spot,from,to] of ways){
    let y=w.ground(...spot(0,from))
    for(let t=0;t<=1;t+=.01){
      const p=spot(0,from+(to-from)*t),next=w.ground(...p)
      assert.ok(gap(p)>.35,`entrance closed at ${p}`)
      assert.ok(Math.abs(next-y)<.45,`jump ${next-y} at ${p}`)
      y=next
    }
  }
  // Both mapped paths meet the terrace at a gap in its parapet.
  for(const p of [[-4176.4,1707.1],[-4173.9,1719.9]] as Point[])assert.ok(gap(p)>.4,`${p} ${gap(p)}`)
})

test('monuments keep clear of roads, walls and paths',()=>{
  const spots:[Point,number][]=[[mamay.p,mamay.ring[1]],[oak.p,.5],[pysanka.a,.3],[pysanka.b,.3],[[-1830.6,1976.3],.3]]
  for(const [p,r] of spots){
    assert.ok(!w.wet(...p)&&!w.wall(...p,r))
    for(const e of w.near(...p).edges)assert.ok(distance(p,nearest(...p,e.a,e.b))>e.r.w/2+r,`${p} on ${e.r.id}`)
  }
  // The boulder with the hole stands in the shallows, a few metres from land.
  assert.ok(w.wet(...lighthouse.p))
  assert.ok(!w.wet(lighthouse.p[0]-6,lighthouse.p[1]))
})
