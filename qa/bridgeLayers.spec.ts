import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera} from 'three'
import {followCamera} from '../src/followCamera.ts'
import {World,isDrive} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {bulkOf} from '../src/bulk.ts'
import {packedWorld} from './packedWorld.ts'

const w=packedWorld.world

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
  const checked=new Set<number>()
  for(const r of w.city.roads.filter(isDrive)){
    for(let i=1;i<r.p.length;i++){
      const [a,b]=r.p[i-1],[u,v]=r.p[i],n=Math.ceil(Math.hypot(u-a,v-b))
      for(let j=0;j<n;j++){
        const x=a+(u-a)*j/n,z=b+(v-b)*j/n
        if(!w.near(x,z).edges.some(e=>e.r.bridge&&e.r.type==='footway'))continue
        const road=roads.ground(x,z)
        checked.add(r.id)
        assert.equal(w.ground(x,z,undefined,true),road,'road '+r.id)
      }
    }
  }
  assert.ok(checked.size>100)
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
      assert.ok(sign*((p.x-x)*Math.sin(yaw)-(p.z-z)*Math.cos(yaw))>1)
    }
  }
})

test('the camera behind a city bus stays below the railway slab and between the uprights',()=>{
  const run=[...new Set(w.riverBridges.values())].find(r=>r.tracks.length&&Math.abs(r.locate(-1742,422).t)<8)!
  const bulk=bulkOf({trolleybus:true,coach:true})
  for(const pitch of [0,-.25])for(const turn of [0,.5])for(const t of [-2,2]){
    const camera=new PerspectiveCamera(),follow=followCamera(camera),p=new Player(w)
    Object.defineProperty(p,'bulk',{value:bulk})
    p.drive=true;p.pitch=pitch;p.speed=12
    for(let s=40;s<run.length-40;s+=3){
      const [x,y,z]=run.pos(s,t),[u,,v]=run.pos(s+.1,t)
      p.x=x;p.y=y;p.z=z;p.yaw=Math.atan2(u-x,z-v)+turn
      assert.equal(follow(p,false,1/60),false,'hidden at '+s)
      const at=run.locate(camera.position.x,camera.position.z),h=camera.position.y-run.top(at.s)
      assert.ok(h<5.5+1e-6,`${h} m above the road at ${s}`)
      assert.ok(Math.abs(at.t)<3.4,`${at.t} m aside at ${s}`)
    }
  }
})
