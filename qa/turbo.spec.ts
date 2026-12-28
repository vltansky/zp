import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedCity} from './packedCity.ts'
import {World,distance} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {start} from '../src/games/taxi.ts'
import {Turbo,rides} from '../src/games/turbo.ts'
import {length,route} from '../src/games/route.ts'
import {roadPilot} from './gamePilots.ts'

test('turbo fares, combos, expiry and the return loop',()=>{
  const t=new Turbo(rides.map(()=>500))
  assert.equal(t.trick(8),0)
  t.stop(.3,0,4,true)
  t.stop(.3,0,0,false)
  assert.equal(t.riding,false)
  assert.equal(t.stop(.25,0,2,true),'pickup')
  assert.equal(t.trick(8),8)
  t.tick(4.9)
  assert.equal(t.trick(10),20)
  t.tick(5)
  assert.equal(t.trick(12),12)
  for(let i=0;i<8;i++)t.trick(8)
  assert.equal(t.combo,5)
  t.breakChain()
  assert.equal(t.combo,0)
  const left=t.left
  assert.equal(t.stop(.25,0,0,true),'paid')
  assert.equal(t.left,left+30)
  assert.equal(t.fares,70)
  for(let i=1;i<rides.length;i++){
    t.stop(.25,0,0,true);t.stop(.25,0,0,true)
  }
  assert.equal(t.ride,rides[1])
  t.tick(t.left)
  assert.equal(t.stop(.25,0,0,true),undefined)
  assert.equal(t.trips,rides.length)
})

test('every turbo fare and transfer is reachable by car',()=>{
  const world=new World(packedCity()),p=new Player(world),dt=1/60
  const t=new Turbo(rides.map(c=>length(route(world,c.from,c.to)!)))
  p.place({id:'game',name:'',current:'',note:'',p:start,target:t.target})
  assert.ok(p.toggle('opening'))
  p.sport=true
  for(let i=0;i<=rides.length*2;i++){
    const target=t.target,path=route(world,[p.x,p.z],target)!
    assert.ok(length(path)<(t.riding?1100:190),'detour on leg '+i+' '+length(path))
    const drive=roadPilot(world,path,4)
    let event
    for(let j=0;j<160/dt&&!event;j++){
      const {f,s}=drive(p,dt)
      p.tick(dt,f,s,false,false,false)
      t.tick(dt)
      event=t.stop(dt,distance([p.x,p.z],target),Math.hypot(p.speed,p.side),p.drive)
    }
    assert.equal(event,i%2?'paid':'pickup','leg '+i+' stopped at '+[p.x,p.z]+' for '+target)
  }
})
