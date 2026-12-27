import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {Player} from '../src/motion.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'

const {world:w,city}=packedWorld
const rocks=[...w.cells.values()].flatMap(c=>c.rocks??[]).filter(s=>s.bankDip!==undefined)

test('Naumova has granite on both shoulders and a broken toe beyond the south beach tree',()=>{
  for(const side of [-1,1]){
    const flank=rocks.filter(s=>(s.z-331)*side>0)
    assert.ok(flank.some(s=>s.height>1.6))
    assert.ok(flank.some(s=>s.y<14.7&&s.r>1))
  }
  assert.ok(rocks.some(s=>Math.hypot(s.x+4376,s.z-355)<3&&s.height>1.75))
  assert.ok(rocks.some(s=>s.z>355&&w.wet(s.x,s.z)&&s.height<=.44))
  const trees=city.trees!.pages.filter(([i,j])=>i===-35&&j===2).flatMap(([i,j,page])=>Array.from(decodeCrowns(i,j,page)))
  assert.ok(trees.length>0)
  for(const s of rocks){
    assert.ok(s.z+s.r<311||s.z-s.r>350)
    assert.ok(trees.every(([x,z])=>Math.hypot(s.x-x,s.z-z)>s.r+.38))
    if(s.height>.44){
      assert.ok(!w.wet(s.x,s.z))
      assert.ok(w.near(s.x,s.z).boulders?.includes(s))
    }
  }
})

test('Naumova footpath continues across the open sand to the pool',()=>{
  const player=new Player(w)
  player.x=-4368.66
  player.z=331.32
  player.y=w.ground(player.x,player.z)
  player.yaw=-Math.PI/2
  for(let i=0;i<360&&player.x> -4379.5;i++){
    player.tick(.02,1,0,false,false,false)
    assert.ok(!w.wet(player.x,player.z))
  }
  assert.ok(player.x<=-4379.5)
})
