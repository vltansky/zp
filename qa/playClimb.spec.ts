import test from 'node:test'
import assert from 'node:assert/strict'
import {Player} from '../src/motion.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {playSites} from '../src/labourParkMemory.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const solid=buildLandmarkObstacles(world.city)
for(const site of ['tracks','tower','booth','climber','tunnel'] as const){
  test('jump onto '+site+', stand and walk off',()=>{
    const p=new Player(world),[x,z]=playSites[site]
    p.obstacle=(x,z,r,_,probe)=>solid(x,z,r,p.y,probe)
    p.x=x+(site==='tunnel'?0:2.1);p.z=z+(site==='tunnel'?1.5:0)
    p.y=world.ground(p.x,p.z);p.yaw=site==='tunnel'?0:-Math.PI/2
    const tick=(f:number,jump=false)=>p.tick(.01,f,0,false,jump,false)
    for(let i=0;i<140;i++)tick(1)
    assert.ok(Math.hypot(p.x-x,p.z-z)>.5)
    for(let i=0;i<20;i++)tick(1,true)
    for(let i=0;i<180;i++)tick(0)
    assert.ok(p.y>world.ground(p.x,p.z)+.6,site+' '+[p.x,p.y,p.z])
    assert.equal(p.vertical,0)
    for(let i=0;i<180;i++)tick(-1)
    assert.ok(Math.abs(p.y-world.ground(p.x,p.z))<.05)
  })
}

test('mapped play houses, platforms and slides use their own local axes',()=>{
  const checked=new Set<string>()
  for(const plot of world.city.details??[])for(const item of plot.play??[]){
    if(!['house','platform','slide','bridge','tower'].includes(item.kind))continue
    const p=new Player(world)
    const side=item.width/2+.34
    p.x=item.x-Math.sin(item.angle)*side;p.z=item.z+Math.cos(item.angle)*side
    p.yaw=item.angle;p.y=world.ground(p.x,p.z)
    if(!p.free(p.x,p.z))continue
    for(let i=0;i<200;i++)p.tick(.01,i<25?1:0,0,false,i<15,false)
    if(p.y>world.ground(p.x,p.z)+.15&&p.vertical===0)checked.add(item.kind)
  }
  assert.ok(checked.size,JSON.stringify([...checked]))
  for(const plot of world.city.details??[])for(const item of plot.play??[]){
    if(['house','platform','slide','bridge','tower'].includes(item.kind))assert.ok(checked.has(item.kind),item.kind)
  }
})
