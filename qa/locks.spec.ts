import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {approachPiers,lockWay} from '../src/dniproHesPlan.ts'
import {Player} from '../src/motion.ts'
import {archStation,chamberHalf,control,lockChannel,lockClear,lockPoint,locks,lowerRoad,newLock,oldLock,oldTowers,portal,quayHalf} from '../src/lockPlan.ts'

const w=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
const player=new Player(w)

test('both locks are cut to their floors between level quays',()=>{
  for(const lock of locks){
    for(const [start,end,level] of lock.floors)for(let s=start+7;s<Math.min(end-7,lock.quays.at(-1)![1]);s+=5){
      for(const t of [-chamberHalf,-4,0,4,chamberHalf]){
        assert.ok(Math.abs(w.height(...lockPoint(lock,s,t))-level)<.01,`floor at ${s}, ${t}`)
      }
    }
    // Terrain may never rise through the masonry that hides its cut edge.
    for(const [start,end,top] of lock.quays)for(let s=start+.5;s<end;s+=1.5)for(const side of [-1,1]){
      for(let t=chamberHalf;t<quayHalf;t+=1.5)
        assert.ok(w.height(...lockPoint(lock,s,side*t))<top+.1,`ground above the quay at ${s}, ${side*t}`)
    }
  }
})

test('the lower canal reaches the river at tailwater level',()=>{
  for(let s=330;s<440;s+=6)assert.ok(Math.abs(w.height(...lockPoint(newLock,s,2))-14.5)<.05,'canal at '+s)
  // The reservoir stays full on the other side of both upper gates.
  for(const lock of locks)assert.ok(w.height(...lockPoint(lock,-6,0))>48)
})

test('a walker can use the quays and both crossings but cannot step into a chamber',()=>{
  for(const lock of locks)for(const [start,end,top] of lock.quays){
    player.y=top+.1
    for(let s=start+4;s<end-4;s+=9)for(const side of [-1,1]){
      if(lock===newLock&&(Math.abs(s-lowerRoad.s)<5||s>portal.start-2&&s<portal.end+2))continue
      if(lock===oldLock&&Math.abs(s-archStation)<6)continue
      const [x,z]=lockPoint(lock,s,side*(chamberHalf+.6))
      assert.ok(!player.free(x,z,false),`open edge at ${s}`)
      if(lock===oldLock&&(Math.abs(s-archStation)<6||oldTowers.some(b=>Math.abs(s-b[0])<6)||w.damCrossingAt(x,z,3)))continue
      const [u,v]=lockPoint(lock,s,side*(chamberHalf+4.5))
      if(lock===newLock&&(s<14||Math.abs(s-control.s)<12))continue
      assert.ok(Math.abs(w.ground(u,v,top)-top-.1)<.01,`quay floor at ${s}`)
      assert.ok(!w.wet(u,v),`wet quay at ${s}`)
    }
  }
  for(const [lock,s] of [[oldLock,archStation],[newLock,(portal.start+portal.end)/2]] as const)for(let t=-8;t<=8;t+=2){
    const [x,z]=lockPoint(lock,s,t)
    player.y=w.ground(x,z)
    assert.ok(player.free(x,z,false),`crossing blocked at ${t}`)
    assert.ok(w.ground(x,z)>50)
  }
})

test('viaduct supports clear the chambers and the deck stays drivable above them',()=>{
  const run=w.damCrossings.get(lockWay)!,stations=approachPiers(run,10)
  assert.equal(stations.length,11)
  for(let i=1;i<stations.length;i++)assert.ok(stations[i]-stations[i-1]>12,'supports in order')
  for(const s of stations.slice(1,-1))for(const t of [-.52,.52]){
    const [x,,z]=run.pos(s,t*run.profile.half)
    assert.ok(!lockChannel(x,z,1.5),'support in the water at '+s)
  }
  for(let s=4;s<run.length-4;s+=4){
    const [x,y,z]=run.pos(s,2.6)
    player.y=y
    assert.ok(player.free(x,z,true,0)||player.free(x,z,true,Math.PI/2)||player.free(x,z,true,Math.PI/4)||player.free(x,z,true,-Math.PI/4),'blocked lane at '+s)
    assert.ok(Math.abs(w.ground(x,z,y,true)-y)<.2)
  }
})

test('street trees keep off the masonry',()=>{
  for(const lock of locks)for(let s=30;s<300;s+=20)assert.ok(lockClear(...lockPoint(lock,s,15)))
  assert.ok(!lockClear(68,-87))
})
