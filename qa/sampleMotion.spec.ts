import assert from 'node:assert/strict'
import test from 'node:test'
import {carBlend,predict,track,type Motion} from '../src/sampleMotion.ts'

const motion=():Motion=>({at:0,gap:0,vx:0,vy:0,vz:0,spin:0})
const pose=(sent:number,x=sent*.02,yaw=0)=>({sent,x,y:0,z:0,yaw})

test('a car remains smooth at 60 fps across delayed and bunched 20 Hz updates',()=>{
  const m=motion()
  let previous=pose(0),x=0,peak=0,error=0,lag=0,frames=0
  // A constant 20 m/s drive. Delays include a relay tick missed every sixth message.
  const delay=[0,30,0,55,5,0]
  for(let frame=0;frame<300;frame++){
    const now=frame*1000/60
    let sent=previous.sent+50
    while(sent+delay[(sent/50)%delay.length]<=now){
      const next=pose(sent)
      track(m,previous,next,now)
      previous=next
      sent+=50
    }
    const step=(predict(m,previous,now).x-x)*carBlend(m,1/60)
    x+=step
    if(frame<60)continue
    peak=Math.max(peak,Math.abs(step))
    error+=(step-20/60)**2
    lag+=now-x/.02
    frames++
  }
  assert.ok(peak<.48&&Math.sqrt(error/frames)<.06&&lag/frames<35,
    JSON.stringify({peak,rms:Math.sqrt(error/frames),lag:lag/frames}))
})

test('arrival bursts preserve sender velocity and shortest rotation across north',()=>{
  const m=motion()
  track(m,pose(3000,0,Math.PI-.01),pose(3050,1,-Math.PI+.01),90)
  track(m,pose(3050,1,-Math.PI+.01),pose(3100,2,-Math.PI+.03),90)
  assert.ok(Math.abs(m.spin-.4)<1e-6)
  assert.equal(m.vx,20)
  const stopped=pose(3150,2)
  track(m,pose(3100,2),stopped,180)
  assert.equal(predict(m,stopped,3000).x,2)
})

test('long silences and invalid sender intervals cannot launch the next sample',()=>{
  const m=motion()
  track(m,pose(0),pose(50),50)
  track(m,pose(50),pose(100),6000)
  assert.equal(m.vx,0)
  track(m,pose(100),pose(100),6001)
  assert.equal(m.vx,0)
})

test('a switch from distant to nearby updates immediately caps the prediction horizon',()=>{
  const m=motion()
  track(m,pose(0),pose(1000),1000)
  track(m,pose(1000),pose(1050),1050)
  assert.ok(predict(m,pose(1050),3000).x<=23)
})

test('legacy and sparse car samples retain the original smoothing',()=>{
  const m=motion()
  for(const gap of [0,.5]){
    m.gap=gap
    assert.equal(carBlend(m,.01),1-Math.exp(-.16))
  }
})

test('a bunched car update cannot fling the body forward or coast for a whole stale interval',()=>{
  const m=motion()
  track(m,pose(0),pose(500),500)
  const dt=1/60
  assert.ok(10*carBlend(m,dt,10)<=.6,'catch-up was faster than a driving car')
  assert.ok(predict(m,pose(500),1100,true).x<=13.5,'stale car coasted past the intersection')
  assert.equal(predict(m,pose(500),1100).x,20,'aircraft and walkers keep their own horizon')
})
test('a timed driving car covers a short missed tick, then gently runs out of prediction',()=>{
  const m=motion()
  track(m,pose(0),pose(50),50)
  const x=(age:number)=>predict(m,pose(50),50+age,true).x
  assert.ok(x(150)>x(100)+.5)
  assert.ok(x(200)-x(150)<x(150)-x(100))
  assert.equal(x(250),x(1000))
})
