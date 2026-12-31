import assert from 'node:assert/strict'
import {test} from 'node:test'
import {distance,inArea,isDrive} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {course,withVictoryStream} from '../src/places/terrain/victoryStream.ts'
import {segCross} from '../src/railOverpasses.ts'
import type {Point} from '../src/types.ts'
import {packedWorld} from './packedWorld.ts'

const {world:w}=packedWorld
const stream=w.city.areas.find(a=>a.id===372796969)!
const crossings=[372796971,362227746,57035328,57035332,162954029,628637902,
  57035323,162943126,1006431812,162943136,629991237,629991238,162943123,57014795,57014787,763057085]

test('the 2015 river runs continuously under the park crossings and joins the Dnipro',()=>{
  assert.equal(withVictoryStream(w.city),w.city)
  const decks=new Set<number>()
  let length=0,upstream=Infinity
  for(let i=1;i<course.length;i++){
    const a=course[i-1],b=course[i],len=distance(a,b),n=Math.ceil(len*2)
    length+=len
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
      assert.ok(inArea(x,z,stream)&&w.riverside(x,z),'dry break '+[x,z])
      const y=w.height(x,z)
      assert.ok(y<=upstream+.001,'uphill at '+[x,z])
      upstream=y
      for(const e of w.near(x,z).edges){
        if(!e.r.bridge||decks.has(e.r.id))continue
        const h=segCross(e.a,e.b,a,b)
        if(!h)continue
        const top=w.ground(h.x,h.z),low=w.height(h.x,h.z)
        assert.ok(inArea(h.x,h.z,stream))
        assert.ok(top>low+.8&&!w.wet(h.x,h.z,top),String(e.r.id))
        if(top-low>2.5)assert.ok(w.wet(h.x,h.z,low))
        decks.add(e.r.id)
      }
    }
  }
  assert.deepEqual(decks,new Set(crossings))
  assert.ok(length>1540&&length<1550)
  const end=course.at(-1)!
  assert.ok(w.city.areas.some(a=>a.type==='water'&&a!==stream&&inArea(...end,a)))
  assert.equal(w.height(...end),w.city.river!.levels[0])
  // Independent locations from the park, on either side of the issue bridge.
  for(const [x,z] of [[2949.94,2176.6],[2941.5,2200],[2854.44,2467.3],[2782.21,2697.94]])assert.ok(w.wet(x,z))
  assert.ok(!w.wet(2929,2175))
  assert.ok(!w.riverside(2656.28,2383.2),'the park fountain is still a separate basin')
})

function cross(a:Point,b:Point,drive:boolean){
  const p=new Player(w),len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
  const lead=drive?4:1.5,x=a[0]-u*lead,z=a[1]-v*lead
  Object.assign(p,{x,z,y:w.ground(x,z),yaw:Math.atan2(u,-v),speed:drive?6:0,drive})
  const moved=()=>(p.x-x)*u+(p.z-z)*v
  for(let i=0;i<700&&moved()<len+2*lead-.3;i++){
    const before=p.y
    p.tick(1/30,drive&&p.speed>6?0:1,0,!drive,false,false)
    assert.ok(!p.swim&&!p.sinking&&Math.abs(p.y-before)<.15)
    assert.ok(Math.abs(p.y-w.ground(p.x,p.z,undefined,drive))<.12)
  }
  assert.ok(moved()>=len+2*lead-.3,'stuck '+[p.x,p.z])
}

test('cross every span in both directions on foot, and all five carriageways by car',()=>{
  for(const id of crossings){
    const r=w.city.roads.find(r=>r.id===id)!
    const [a,b]=r.p
    for(const drive of isDrive(r)?[false,true]:[false]){
      cross(a,b,drive)
      cross(b,a,drive)
    }
  }
})

test('approaches, turn lanes and park paths keep a dry full width',()=>{
  for(const r of w.city.roads){
    if(r.bridge||!r.p.some(([x,z])=>x>2500&&x<3400&&z>1550&&z<3100))continue
    for(let i=1;i<r.p.length;i++){
      const a=r.p[i-1],b=r.p[i],len=distance(a,b)
      if(!len)continue
      const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
      for(let j=0;j<=Math.ceil(len);j++)for(const d of [-r.w/2,0,r.w/2]){
        const x=a[0]+Math.min(len,j)*u-d*v,z=a[1]+Math.min(len,j)*v+d*u
        assert.ok(!inArea(x,z,stream),String(r.id))
        if(r.id===1526154854||r.id===1526154855)assert.ok(w.height(x,z)>19.5)
      }
    }
  }
})

test('swim under the reported bridge at local water level and return to the bank',()=>{
  const p=new Player(w)
  p.x=2944;p.z=2193;p.y=w.height(p.x,p.z);p.yaw=Math.atan2(5,15)
  p.enterWater()
  for(let i=0;i<180;i++){
    p.tick(1/30,1,0,true,false,false)
    assert.ok(p.swim&&Math.abs(p.swim.surface-w.height(p.x,p.z))<.05)
  }
  assert.ok(p.z<2185&&p.swim?.floating)
  p.yaw=Math.PI/2
  for(let i=0;i<120;i++)p.tick(1/30,1,0,true,false,false)
  assert.ok(!p.swim&&!w.wet(p.x,p.z)&&p.x>2952)
})

test('both banks allow entry and exit on foot while cars cannot ford the park stream',()=>{
  const a:Point=[2931.84,2191.33],b:Point=[2954.4,2199.51]
  for(const [start,end] of [[a,b],[b,a]]){
    const p=new Player(w),[x,z]=start
    Object.assign(p,{x,z,y:w.ground(x,z),yaw:Math.atan2(end[0]-x,z-end[1])})
    let floated=false
    for(let i=0;i<300&&Math.hypot(p.x-end[0],p.z-end[1])>1;i++){
      p.tick(1/30,1,0,true,false,false)
      if(p.swim?.floating)floated=true
    }
    assert.ok(floated&&!p.swim&&Math.hypot(p.x-end[0],p.z-end[1])<1)
    assert.ok(!p.free(2943.12,2195.42,true,p.yaw,true))
  }
})

test('the diagonal edge of the coastal deck supports feet without capturing a swimmer',()=>{
  const a:Point=[2674.56,2807.39],b:Point=[2692.27,2823.58]
  cross(a,b,false)
  cross(b,a,false)
  const x=2681.58,z=2813.41,water=w.height(x,z),deck=w.ground(x,z)
  assert.ok(deck-water>3)
  assert.ok(!w.wet(x,z,deck)&&w.wet(x,z,water))
  assert.equal(w.ground(x,z,water),water)
})
