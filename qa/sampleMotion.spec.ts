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
