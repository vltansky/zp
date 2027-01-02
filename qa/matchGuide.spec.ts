import assert from 'node:assert/strict'
import test from 'node:test'
import {arenaCentre,arenaLevel,arenaPoint} from '../src/arenaPlan.ts'
import {Player} from '../src/motion.ts'
import {atArena,hasArena,matchDestination,matchStatus,onNorthStand} from '../src/matchday/guide.ts'
import {createMatch,loopLength} from '../src/matchday/match.ts'
import {matchFinalSeconds,matchWindow} from '../src/matchday/schedule.ts'
import {matchTravel} from '../src/matchday/travel.ts'
import {surveyWith} from './surveyWith.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'

const hour=3_600_000,base=500_000*hour

test('the match countdown leads to kickoff, then to the final whistle',()=>{
  assert.equal(matchStatus(base-5*60_000,false),'Початок за 5:00')
  assert.equal(matchStatus(base-1_000,false),'Початок за 0:01')
  assert.equal(matchStatus(base,false),'До кінця 13:47')
  assert.equal(matchStatus(base+10*60_000,false),'До кінця 3:47')
  const sim=createMatch()
  assert.equal(sim.state(matchFinalSeconds-1).phase,'second')
  assert.equal(sim.state(matchFinalSeconds).phase,'fulltime')
  assert.equal(matchStatus(base+matchFinalSeconds*1000,false),'Фінальний свисток')
  assert.equal(matchWindow(base+867_000,false).state,'idle')
  assert.equal(matchStatus(base+30*60_000,false),'Початок за 30:00')
  assert.match(matchStatus(base+30*60_000,true),/^До кінця/)
});

test('match shortcuts put a driver on foot in the north stand or beside their ball',()=>{
  const {city,world}=surveyWith('details')
  assert.ok(hasArena(city))
  const obstacle=buildLandmarkObstacles(city)
  const player=new Player(world)
  const jump=(place:Parameters<Player['place']>[0])=>player.place(place)
  for(const spot of ['stand','pitch'] as const){
    const moved=arenaPoint(8,-10)
    const d=matchDestination(spot,spot==='pitch'?{x:moved[0],z:moved[1]}:undefined)
    player.drive=true
    assert.ok(matchTravel(player,jump,d.p,'match',d.face))
    assert.deepEqual([player.x,player.z],d.p)
    assert.equal(player.drive,false)
    assert.ok(atArena(player.x,player.z))
    assert.ok(!world.wall(player.x,player.z,.32)&&!obstacle(player.x,player.z,.32),'clear landing')
    const dx=d.face[0]-player.x,dz=d.face[1]-player.z
    assert.ok((Math.sin(player.yaw)*dx-Math.cos(player.yaw)*dz)/Math.hypot(dx,dz)>.999,'facing the destination')
    if(spot==='stand'){
      assert.ok(player.y>arenaLevel+1)
      assert.ok(onNorthStand(player))
      assert.deepEqual(d.face,arenaCentre)
    }else{
      assert.ok(!onNorthStand(player))
      assert.ok(Math.hypot(player.x-moved[0],player.z-moved[1])<1.65)
    }
  }
  assert.ok(!atArena(...arenaPoint(-150,0)))
});
