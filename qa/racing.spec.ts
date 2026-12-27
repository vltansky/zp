import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {Race,races,time} from '../src/games/race.ts'
import {Progress} from '../src/games/progress.ts'
import {NitroTank} from '../src/nitro.ts'
import {roadPilot} from './gamePilots.ts'

test('countdown, ordered gates, timeout and rivals finishing ahead',()=>{
  const r=new Race(0),g=r.gate
  r.frame(3,g.x,g.z)
  assert.equal(r.passed,0)
  r.frame(.1,r.gates[1].x,r.gates[1].z)
  assert.equal(r.passed,0)
  while(r.elapsed<65)r.frame(.1,0,0)
  for(const gate of r.gates)r.frame(.1,gate.x,gate.z)
  assert.equal(r.place,4)
  assert.equal(r.result().met[0],false)
  assert.ok(r.result().seconds)
  r.elapsed=r.limit+1
  assert.equal(r.result().seconds,undefined)
  assert.equal(time(59.999),'1:00.00')
})

test('cup records retain the fastest finish and stay separate from the story',()=>{
  const data=new Map<string,string>()
  const storage=()=>({getItem:(key:string)=>data.get(key)??null,setItem:(k:string,v:string)=>data.set(k,v)})
  const book=new Progress(races,storage,'cup')
  assert.ok(!book.unlocked('race-2'))
  for(const seconds of [48,35,41,undefined])book.record(races[0],{seconds,met:[!!seconds,false,false],rows:[]})
  const loaded=new Progress(races,storage,'cup')
  assert.equal(loaded.best('race-1').seconds,35)
  assert.ok(loaded.unlocked('race-2'))
  assert.equal(data.size,1)
  const tank=new NitroTank()
  tank.limited=true
  tank.step(5,true,true)
  tank.reset()
  assert.equal(tank.step(.1,true,true),false)
})

test('the real car can follow all three courses on the mapped roads',()=>{
  const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()))
  for(const {level} of races){
    const race=new Race(level),p=new Player(world),dt=1/60,g=race.gate
    const {path,laps,weather}=race.course
    p.place({id:'game',name:'',current:'',note:'',p:path[0],target:path[1]})
    assert.ok(p.free(g.a,g.b,true,g.yaw))
    Object.assign(p,{x:g.a,z:g.b,yaw:g.yaw,drive:true})
    p.tank.limited=true
    const pilot=roadPilot(world,laps===1?path:[...path,...path.slice(1)],6,level?30:44)
    race.elapsed=0
    while(race.gate&&race.elapsed<race.limit){
      const {f,s}=pilot(p,dt),before=race.passed
      p.tick(dt,f,s,f>.9&&Math.abs(s)<.15,false,weather==='Rain')
      race.frame(dt,p.x,p.z)
      if(race.passed!==before)p.tank.level=Math.min(1,p.tank.level+.22)
    }
    assert.deepEqual(race.result().met,[true,true,true],races[level].title+' '+time(race.elapsed))
    assert.equal(race.lapTimes.length,laps)
  }
})
