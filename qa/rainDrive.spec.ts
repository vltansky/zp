import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RainDrive,waterAt} from '../src/rainDrive.ts'
import {tyreTracks} from '../src/tyreTracks.ts'
import {driveEffects} from '../src/driveEffects.ts'
import {pools} from '../src/wetness.ts'
import type {Player} from '../src/motion.ts'

function car(){
  return {x:-12,z:1.75,y:0,yaw:0,grade:0,speed:19,model:0,drive:true,skid:0,poseVersion:0,
    roadContact:{surface:'asphalt',rain:new RainDrive()}} as Player
}
test('only the left rear wheel is in this basin, and the tyre dries after leaving',()=>{
  const p=car(),rain=p.roadContact.rain
  const sample=(z:number,grade=0,version=0)=>rain.sample(p.x,z,0,grade,0,version,[1.446,.966,.716],1,.05,true)
  assert.equal(waterAt(p.x-.716,p.z+.966,0),0)
  sample(p.z)
  assert.deepEqual([...rain.water],[0,0,1,0])
  assert.equal(rain.left,1);assert.equal(rain.right,0)
  sample(p.z-1,.13)
  assert.equal(rain.left,0)
  assert.ok(rain.film[2]>0&&rain.film[2]<1)
  sample(p.z-1,.13,1)
  assert.equal(rain.film[2],0)
})

test('wet marks and directional fans reuse the fixed pools and stop at gaps',()=>{
  const old=pools.value
  try{
    pools.value=1
    const p=car(),t=tyreTracks(()=>0),fx=driveEffects()
    const track=t.mesh.geometry,particles=fx.mesh.geometry
    const frame=(detail=true)=>{t.update(p,.05,true,detail);fx.update(p,.05,true,true)}
    frame(false);p.z-=.25;frame(false)
    assert.ok(p.roadContact.rain.left>0)
    assert.equal(track.drawRange.count,0);assert.equal(fx.mesh.visible,false)
    p.z=1.75;p.poseVersion++
    frame()
    assert.ok(fx.mesh.visible)
    assert.ok(particles.attributes.position.getX(0)<p.x)
    assert.ok(particles.attributes.position.getZ(0)>p.z)
    p.z-=.25;frame()
    assert.equal(track.drawRange.count,12)
    assert.ok(track.attributes.stamp.getY(0)>0)
    assert.equal(track.attributes.stamp.getY(4),0)
    p.poseVersion++;p.z-=.25;frame()
    assert.equal(track.drawRange.count,12)
    frame(false)
    assert.equal(t.mesh.visible,false)
    p.passage={} as NonNullable<Player['passage']>;frame()
    assert.equal(p.roadContact.rain.left,0)
    assert.ok(p.roadContact.rain.film.every(n=>n===0))
    p.passage=undefined
    const buffer=track.attributes.position,points=particles.attributes.position
    for(let i=0;i<1200;i++){p.z-=.35;frame()}
    assert.equal(track.attributes.position,buffer);assert.equal(particles.attributes.position,points)
    assert.equal(track.drawRange.count,256*12)
    assert.equal(points.count,48);assert.ok(particles.drawRange.count<=48)
    pools.value=0;t.update(p,18)
    assert.equal(t.mesh.visible,false)
  }finally{pools.value=old}
})
