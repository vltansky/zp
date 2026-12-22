import assert from 'node:assert/strict'
import test from 'node:test'
import {streetLife} from '../src/streetLife.ts'
import {streetSchedule} from '../src/streetSounds.ts'
import {soundVoices} from '../src/soundScene.ts'
import {shot,shotStride,shots} from '../src/soundField.ts'
import {roadWetness} from '../src/engineSound.ts'

const p={x:0,z:0,yaw:0},scene={hour:20,rain:false,open:.5,traffic:.5,height:0,inside:false,roof:false,gust:.4}
const park=[{type:'tree',p:[3,2]}] as const

test('a passing vehicle can scatter birds once, leaving a quiet interval',()=>{
  const car={x:4,z:1,speed:16},life=streetLife(()=>0)
  const tick=(t:number,hour=9,rain=false)=>life.tick(t,p,park,[car],hour,rain,[])
  assert.equal(tick(0,2).takeoff,undefined)
  life.reset()
  assert.equal(tick(1,9,true).takeoff,undefined)
  life.reset()
  const flock=tick(2).takeoff!
  assert.ok(flock.length>0&&flock.length<=shots*shotStride&&flock.every(Number.isFinite))
  assert.equal(tick(3).quiet,true)
  assert.equal(tick(5).quiet,false)
  car.x=20;tick(6);car.x=3
  assert.equal(tick(7).takeoff,undefined)
  assert.equal(tick(8).quiet,false,'give birds a chance to sing even in steady traffic')
  car.x=21;tick(10);car.x=4
  assert.ok(tick(11).quiet)
})

test('a replying dog is spatially distinct and cancels when leaving the yard',()=>{
  const yards=[{type:'yard',p:[2,0]},{type:'yard',p:[-18,0]}] as const
  for(const stay of [true,false]){
    const life=streetSchedule(()=>0)
    life.tick(0,p,yards,[],14,false)
    const bark=life.tick(2,p,yards,[],14,false)!
    assert.equal(bark[shot.x],2)
    const answer=life.tick(2.7+bark[shot.length],p,stay?yards:[],[],14,false)
    if(stay)assert.equal(answer![shot.x],-18)
    else assert.equal(answer,undefined)
  }
})

test('a latch closes the nearest audible window, losing brightness and level',()=>{
  const life=streetLife(()=>0),items=[{type:'flat',p:[4,1]}] as const
  const tick=(t:number)=>{
    const voices=soundVoices(p,items,[],scene)
    const {latch,phrase}=life.tick(t,p,items,[],scene.hour,false,voices)
    return {latch,phrase,...voices.find(v=>v.layer==='television')!.row}
  }
  const open=tick(0),music=tick(6),closed=tick(22)
  assert.ok(music.phrase!.length>tick(23).phrase!.length)
  assert.equal(open.latch,undefined)
  assert.equal(closed.latch![shot.x],4)
  assert.ok(closed.freq!<open.freq!&&closed.level!<open.level!)
  assert.equal(tick(56).level,open.level)
})

test('rain follows tree, shelter and bridge cover, passing traffic follows drying asphalt',()=>{
  const layers=(changes:Partial<Parameters<typeof soundVoices>[3]>)=>
    soundVoices(p,park,[{x:4,z:1,speed:10}],{...scene,rain:true,...changes})
  assert.ok(layers({}).some(v=>v.layer==='drips'))
  assert.ok(layers({canopy:true}).some(v=>v.layer==='canopy'))
  assert.ok(!layers({covered:true}).some(v=>v.layer==='drips'))
  const hiss=(dt:number)=>layers({rain:false,wet:roadWetness(1,0,dt)}).find(v=>v.layer==='tyres')!.row.noise!
  assert.ok(hiss(0)>hiss(15)&&hiss(15)>hiss(120))
})
