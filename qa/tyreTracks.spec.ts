import assert from 'node:assert/strict'
import test from 'node:test'
import {tyreTracks} from '../src/tyreTracks.ts'
import type {Player} from '../src/motion.ts'

test('skid strips stop at gaps, expire and never allocate more track geometry',()=>{
  const tracks=tyreTracks(()=>1)
  const p={x:0,y:1,z:0,yaw:0,model:1,drive:true,skid:1,world:{ground:()=>1}} as Player
  const g=tracks.mesh.geometry
  const buffer=g.getAttribute('position')
  tracks.update(p,.01)
  p.z-=.5;tracks.update(p,.01)
  assert.equal(g.drawRange.count,12)
  p.z-=100;tracks.update(p,.01)
  assert.equal(g.drawRange.count,12)
  p.skid=0;tracks.update(p,.01)
  p.skid=1;p.z-=1;tracks.update(p,.01)
  assert.equal(g.drawRange.count,12)
  for(let i=0;i<320;i++){p.z-=.5;tracks.update(p,.01)}
  assert.equal(g.drawRange.count,g.index!.count)
  assert.equal(buffer,g.getAttribute('position'))
  p.skid=0;tracks.update(p,18)
  assert.equal(tracks.mesh.visible,false)
  assert.equal(g.drawRange.count,0)
})

test('braking and drifting follow both rendered tyre edges across cambers, crests and decks',()=>{
  const axles=[[.966,.716],[1.28,.63],[1.15,.655],[1.12,.716],[.9975,.614]]
  for(const [model,[rear,half]] of axles.entries())for(const yaw of [0,.92,-2.3]){
    const s=Math.sin(yaw),c=Math.cos(yaw)
    const road=(x:number,z:number,level:number)=>level-0.12*Math.abs(x*s-z*c)+.09*(x*c+z*s)
    const tracks=tyreTracks(road)
    const p={x:s*(rear-.6),y:18,z:-c*(rear-.6),yaw,model,drive:true,skid:.8,world:{ground:()=>17.85}} as Player
    tracks.update(p,.04)
    p.x+=s*1.2+c*.25;p.z+=-c*1.2+s*.25
    tracks.update(p,.04)
    const g=tracks.mesh.geometry,pos=g.getAttribute('position')
    for(let i=0;i<g.drawRange.count/12*8;i++){
      const at=(j:number)=>road(pos.getX(j),pos.getZ(j),18)
      const gap=pos.getY(i)-at(i)
      assert.ok(gap>0&&gap<.012,'model '+model+' gap '+gap)
      if(i%4<2){
        const j=i+2
        const mid=road((pos.getX(i)+pos.getX(j))/2,(pos.getZ(i)+pos.getZ(j))/2,18)
        assert.ok(Math.abs((pos.getY(i)+pos.getY(j))/2-mid)<.015)
      }
    }
    const last=g.drawRange.count/12*8
    assert.ok(last>0)
    for(const side of [-1,1]){
      const i=last-(side<0?6:2)
      const x=(pos.getX(i)+pos.getX(i+1))/2-p.x,z=(pos.getZ(i)+pos.getZ(i+1))/2-p.z
      assert.ok(Math.abs(x*c+z*s-side*half)<.001)
      assert.ok(Math.abs(x*s-z*c+rear)<.001)
    }
  }
})

test('dry sliding emits a bounded trail, wet roads suppress it and reduced motion clears it',async()=>{
  const {driveEffects}=await import('../src/driveEffects.ts')
  const fx=driveEffects()
  const p={drive:true,model:2,x:0,y:0,z:0,yaw:0,skid:1,side:6,speed:22,poseVersion:0} as Player
  fx.update(p,.1,true,true)
  assert.ok(!fx.mesh.visible)
  for(let i=0;i<60;i++)fx.update(p,.05,true,false)
  const n=fx.mesh.geometry.drawRange.count
  assert.ok(fx.mesh.visible&&n>0&&n<=48)
  fx.update(p,.01,false,false)
  assert.ok(!fx.mesh.visible)
  p.impact={strength:6,kind:'car',x:1,z:0}
  fx.update(p,.01,true,true)
  assert.equal(fx.mesh.geometry.drawRange.count,9)
  for(let i=0;i<12;i++)fx.update(p,.05,true,true)
  assert.ok(!fx.mesh.visible)
})

test('rain throws bounded spray from the trailing tyres and from nearby passing cars',async()=>{
  const {driveEffects,exhaustHeat}=await import('../src/driveEffects.ts')
  const {damp}=await import('../src/wetness.ts')
  const fx=driveEffects(),g=fx.mesh.geometry,old=damp.value
  const p={drive:true,x:0,y:0,z:0,model:2,yaw:0,side:0,speed:0,skid:0,poseVersion:0,
    world:{ground:()=>2,height:()=>2}} as unknown as Player
  const car={x:4,z:0,u:1,v:0,speed:12,shape:.2} as import('../src/traffic.ts').Motorist
  try{
    damp.value=1
    fx.update(p,.05,true,true)
    assert.ok(!fx.mesh.visible&&exhaustHeat.w>0&&exhaustHeat.z>1.8)
    p.speed=20
    fx.update(p,.05,true,true)
    assert.equal(exhaustHeat.w,0)
    assert.equal(g.drawRange.count,2)
    assert.ok(g.attributes.position.getX(0)<0&&g.attributes.position.getX(1)>0)
    assert.ok(g.attributes.position.getZ(0)>0&&g.attributes.style.getY(0)>1)
    p.drive=false;p.poseVersion++
    fx.update(p,.05,true,true,{cars:[car]})
    assert.equal(g.drawRange.count,2)
    assert.ok(g.attributes.position.getY(0)>2)
    for(let i=0;i<50;i++)fx.update(p,.04,true,true,{cars:[car]})
    assert.ok(g.drawRange.count<=48)
    car.x=80
    for(let i=0;i<10;i++)fx.update(p,.05,true,true,{cars:[car]})
    assert.ok(!fx.mesh.visible)
  }finally{damp.value=old}
})

test('loose surfaces deposit dust faster than asphalt and rain washes it off',async()=>{
  const {dustLoad}=await import('../src/roadDust.ts')
  const dry=dustLoad(1,100,'gravel',5,0,0)
  assert.ok(dry>dustLoad(1,100,'asphalt',5,0,0))
  assert.equal(dustLoad(dry,100,'earth',5,0,1),dry)
  assert.ok(dustLoad(dry,0,'gravel',20,1,1)<dry)
  assert.ok(dustLoad(dry,0,'gravel',100,1,1)>=0)
})

test('rolling tyres leave no marks, below the visible slip or without any',()=>{
  const tracks=tyreTracks(()=>1)
  const p={x:0,y:1,z:0,yaw:0,model:1,drive:true,skid:0,world:{ground:()=>1}} as Player
  for(const skid of [0,.04])for(let i=0;i<20;i++){p.skid=skid;p.z-=.5;tracks.update(p,.01)}
  assert.equal(tracks.mesh.geometry.drawRange.count,0)
  p.skid=.5
  for(let i=0;i<2;i++){p.z-=.5;tracks.update(p,.01)}
  assert.ok(tracks.mesh.geometry.drawRange.count>0)
})
