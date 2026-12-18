import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {test} from 'node:test'
import {PerspectiveCamera} from 'three'
import {followCamera} from '../src/followCamera.ts'
import {World,isDrive} from '../src/geography.ts'
import {Player} from '../src/motion.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))

test('the DniproHES road stays above the upper pool through the mid-channel joint',()=>{
  const a=w.city.roads.find(r=>r.id===810577360)!,b=w.city.roads.find(r=>r.id===368431594)!
  const [start,joint]=w.bridges.get(a)!,[next,end]=w.bridges.get(b)!
  assert.deepEqual(a.p.at(-1),b.p[0])
  assert.equal(joint,next)
  assert.ok(joint>start&&joint<end,'shared seam sits below the banks')
  for(const road of [a,b])for(const [x,z] of road.p){
    assert.ok(w.ground(x,z,undefined,true)>w.city.river!.levels[1])
  }
})

test('pedestrian spans never lift a vehicle off a mapped road',()=>{
  // Independently remove pedestrian decks from the reference network.
  // Both worlds keep the same road bridges, terrain, water and approach grades.
  const roads=new World({...w.city,roads:w.city.roads.filter(r=>!r.bridge||isDrive(r))})
  const overlaps=new Set<number>()
  for(const r of w.city.roads.filter(isDrive)){
    for(let i=1;i<r.p.length;i++){
      const [a,b]=r.p[i-1],[u,v]=r.p[i],n=Math.ceil(Math.hypot(u-a,v-b))
      for(let j=0;j<n;j++){
        const x=a+(u-a)*j/n,z=b+(v-b)*j/n
        if(!w.near(x,z).edges.some(e=>e.r.bridge&&e.r.type==='footway'))continue
        const road=roads.ground(x,z)
        if(w.ground(x,z)-road>.1)overlaps.add(r.id)
        assert.equal(w.ground(x,z,undefined,true),road,'road '+r.id)
      }
    }
  }
  assert.ok(overlaps.has(387694545))
})

test('forward and reverse chase keep the car visible beneath the walking decks',()=>{
  for(const [x,z,yaw] of [[-1997.93,-2212.57,-.904],[-1542.58,-1448.58,-.036]]){
    for(const reverse of [true,false])for(const frames of [[1/30],[1/60],[1/120],[.009,.014,.045,.008,.024]]){
      const p=new Player(w),follow=followCamera(new PerspectiveCamera())
      const sign=reverse?-1:1
      p.x=x-sign*5*Math.sin(yaw);p.z=z+sign*5*Math.cos(yaw)
      p.drive=true;p.yaw=yaw;p.pitch=-.035;p.speed=sign*6
      p.y=w.ground(p.x,p.z,undefined,true)
      let time=0
      for(let i=0;time<2;i++){
        const dt=frames[i%frames.length],n=Math.ceil(dt*100)
        for(let k=0;k<n;k++){
          const y=p.y
          p.tick(dt/n,time<1.33?sign:0,0,false,time>=1.33,false)
          assert.ok(Math.abs(p.y-y)<.1,'unexpected road step at '+p.x)
        }
        assert.equal(follow(p,false,dt),false,'hidden at '+p.x)
        time+=dt
      }
      assert.equal(p.damage,0)
      assert.ok(sign*((p.x-x)*Math.sin(yaw)-(p.z-z)*Math.cos(yaw))>1)
    }
  }
})
