import {decode} from '../src/cityWire.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {SkippingStone,stoneTarget,StoneGame} from '../src/skippingStone.ts'

const {world}=packedWorld
function beach(){
  const p=new Player(world)
  p.x=-195;p.z=1763;p.y=world.ground(p.x,p.z);p.pitch=-.12;p.yaw=220*Math.PI/180
  return p
}

test('skip out across the Dnipro, losing range on each bounce',()=>{
  for(const hz of [10,60,144]){
    const p=beach(),stone=new SkippingStone(),hits:number[]=[]
    assert.ok(stone.throw(p))
    assert.ok(!stone.throw(p))
    p.yaw+=Math.PI
    for(let i=0;i<4*hz&&stone.airborne;i++)stone.step(world,1/hz,(x,y,z)=>{
      assert.equal(y,world.height(x,z))
      assert.ok(world.wet(x,z,y))
      hits.push(Math.hypot(x-p.x,z-p.z))
    })
    assert.equal(stone.airborne,false)
    assert.equal(hits.length,5)
    assert.ok(Math.abs(hits[0]-8)<.15)
    for(let i=2;i<hits.length;i++)assert.ok(hits[i]-hits[i-1]<hits[i-1]-hits[i-2])
  }
})

test('only offer a throw on foot facing open water',()=>{
  const p=beach()
  assert.ok(stoneTarget(p))
  p.drive=true
  assert.ok(!stoneTarget(p))
  p.drive=false;p.yaw+=Math.PI
  assert.ok(!stoneTarget(p))
})

test('a shallow charged release goes farther, scores more and saves a personal best',()=>{
  const p=beach(),game=new StoneGame()
  const play=(ms:number,pitch:number)=>{
    p.pitch=pitch
    game.begin('KeyE',100)
    assert.ok(game.finish(p,'KeyE',100+ms))
    let hits=0
    for(let i=0;i<600&&game.airborne;i++)game.step(world,1/60,()=>hits++)
    assert.ok(!game.airborne)
    assert.equal(game.skips,hits-1)
    game.score()
    return {count:game.skips,range:Math.hypot(game.x-p.x,game.z-p.z)}
  }
  const tap=play(0,-.12),full=play(1100,-.12),steep=play(1200,-.85)
  assert.ok(full.range>tap.range&&full.count>tap.count)
  assert.ok(steep.count<full.count)
  assert.equal(game.best,full.count)
  assert.ok(!game.record)
})

test('cancelled holds do not throw and repeated poses replay a single launch in the original direction',()=>{
  const p=beach(),sender=new StoneGame(),receiver=new StoneGame()
  sender.begin(1,0);sender.cancel()
  assert.ok(!sender.finish(p,1,500)&&!sender.airborne)
  sender.begin(2,0)
  assert.ok(sender.finish(p,2,1100))
  const pose=decode(JSON.stringify({type:'pose',model:-1,seq:1,jump:false,x:p.x,y:p.y,z:p.z,yaw:0,...sender.fields(performance.now())}))
  assert.ok(pose?.type==='pose')
  receiver.receive('friend',pose,p)
  const other=receiver.nearby.get('friend')!
  assert.ok(other)
  for(const stone of [sender,other])stone.step(world,.4,()=>{})
  assert.ok(Math.hypot(sender.x-other.x,sender.z-other.z,sender.y-other.y)<.12)
  receiver.nearby.clear()
  receiver.receive('friend',pose,p)
  assert.equal(receiver.nearby.size,0)
  assert.equal(sender.fields(performance.now()+1000),undefined)
})
