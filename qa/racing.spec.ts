import {buildCourse} from '../src/games/creator/planTrack.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Lap,bump,loop,grid,Records,sampleAt} from '../src/games/timeTrial.ts'
import {Player} from '../src/motion.ts'
import {Race,races,time} from '../src/games/race.ts'
import {Progress} from '../src/games/progress.ts'
import {impacts} from '../src/impact.ts'
import {NitroTank} from '../src/nitro.ts'
import {roadPilot} from './gamePilots.ts'
import {packedWorld} from './packedWorld.ts'

test('countdown, ordered gates, timeout and rivals finishing ahead',()=>{
  const r=new Race(0),g=r.gate
  r.frame(3,g.x,g.z)
  assert.equal(r.passed,0)
  r.frame(.1,r.gates[1].x,r.gates[1].z)
  assert.equal(r.passed,0)
  while(r.elapsed<170)r.frame(.1,0,0)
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
  // The sprint that used to open the cup is gone, so its first race is open at once.
  assert.ok(book.unlocked('race-2')&&!book.unlocked('race-3'))
  for(const seconds of [48,35,41,undefined])book.record(races[0],{seconds,met:[!!seconds,false,false],rows:[]})
  const loaded=new Progress(races,storage,'cup')
  assert.equal(loaded.best('race-2').seconds,35)
  assert.ok(loaded.unlocked('race-3'))
  assert.equal(data.size,1)
  const tank=new NitroTank()
  tank.limited=true
  tank.step(5,true,true)
  tank.reset()
  assert.equal(tank.step(.1,true,true),false)
})

test('the real car can follow both courses on the mapped roads',()=>{
  const world=packedWorld.world
  for(const {level} of races){
    const race=new Race(level),p=new Player(world),dt=1/60,g=race.gate
    const {path,laps,weather}=race.course
    p.place({id:'game',name:'',current:'',note:'',p:path[0],target:path[1]})
    assert.ok(p.free(g.a,g.b,true,g.yaw))
    Object.assign(p,{x:g.a,z:g.b,yaw:g.yaw,drive:true})
    p.sport=true;p.tank.limited=true
    const pilot=roadPilot(world,[...path,...path.slice(1)],6,30)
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

test('Myru time trial uses ordered crossings, elapsed time and distance-based splits',()=>{
  const drive=(hz:number,speed:number,best?:Lap,stall=false)=>{
    const lap=new Lap()
    for(const g of loop){
      const n=Math.ceil(g.len*hz/speed)
      for(let i=1;i<=n&&lap.gate;i++){
        const f=i/n
        lap.step(g.len/speed/n+(stall&&i===2&&g===loop[0]?.45:0),
          {x:i===n?g.x:g.a+g.u*g.len*f,z:i===n?g.z:g.b+g.v*g.len*f,yaw:g.yaw},best?.samples)
      }
    }
    assert.equal(lap.invalid,'')
    assert.equal(lap.passed,loop.length)
    assert.equal(lap.splits.length,2)
    for(const [i,g] of [loop[2],loop[5]].entries())
      assert.ok(Math.abs(lap.splits[i]-g.distance/speed-(stall?.45:0))<1e-6)
    return lap
  }
  const best=drive(60,15)
  for(const hz of [30,60,120]){
    const run=drive(hz,15,best,true)
    assert.ok(Math.abs(run.elapsed-best.elapsed-.45)<.0001)
    assert.ok(Math.abs(run.delta!-.45)<.0001)
    assert.ok(drive(hz,16,best).delta!<0)
  }
  const g=loop[0],lap=new Lap()
  lap.step(.1,{...grid,x:grid.x+g.u,z:grid.z+g.v},best.samples)
  assert.ok(lap.delta!>0)
  lap.step(.1,grid,best.samples)
  assert.equal(lap.delta,undefined)
  lap.step(.1,loop[3])
  assert.ok(lap.invalid)
  let data=''
  const store=()=>({getItem:()=>data,setItem:(_:string,s:string)=>{data=s}} as Storage)
  const records=new Records(store)
  assert.ok(records.save(best.samples))
  assert.equal(records.save(drive(30,12).samples),false)
  assert.deepEqual(new Records(store).best,best.samples)
  assert.ok(new Records(()=>{throw Error('disabled')}).save(best.samples))
  data='[null,null]'
  assert.equal(new Records(store).best,undefined)
  const angle=sampleAt([{...grid,d:0,t:0,yaw:3.1},{...grid,d:1,t:1,yaw:-3.1}],'t',.5)
  assert.ok(Math.abs(angle.yaw-Math.PI)<.001)
})

test('the quicker Tavria completes a clean Myru lap on the real streets',()=>{
  const p=new Player(packedWorld.world),lap=new Lap(),dt=1/60
  Object.assign(p,grid,{drive:true,sport:true,y:p.world.ground(grid.x,grid.z,undefined,true)})
  p.tank.limited=true
  const pilot=roadPilot(p.world,[[grid.x,grid.z],...loop.map(g=>[g.x,g.z] as [number,number]),
    [grid.x+20*loop[0].u,grid.z+20*loop[0].v]],5,24)
  while(lap.gate&&!lap.invalid&&lap.elapsed<100){
    const {s,f}=pilot(p,dt)
    p.tick(dt,f,s,false,false,false)
    assert.equal(p.impactDelay,0)
    lap.step(dt,p)
  }
  assert.equal(lap.invalid,'','gate '+lap.passed+' at '+p.x+','+p.z)
  assert.equal(lap.passed,loop.length)
  console.log('Myru lap',lap.elapsed)
})

test('a bump costs time and a wide corner can be driven back',()=>{
  const world=packedWorld.world,p=new Player(world),g=loop[0]
  const free=({x,z,yaw}:{x:number;z:number;yaw:number})=>p.free(x,z,true,yaw)
  const lap=new Lap(),at=(n:number)=>({x:g.a+g.u*n,z:g.b+g.v*n,yaw:g.yaw})
  assert.equal(lap.hit(),false,'nothing to lose before the start')
  for(let i=1;i<=40;i++)lap.step(.05,at(i))
  assert.ok(lap.hit())
  assert.equal(lap.hit(),false,'the same crash')
  assert.ok(Math.abs(lap.elapsed-2-bump)<1e-9)
  for(let i=41;i<=80;i++)lap.step(.05,at(i))
  assert.ok(lap.hit())
  assert.equal(lap.penalty,2*bump)
  // Sail past the last corner of the leg: no gate, no end of the lap.
  const turn=loop.findIndex(k=>Math.abs(k.turn)>.5),k=loop[turn],wide=new Lap()
  for(const gate of loop.slice(0,turn))for(let i=1;i<=100;i++)
    wide.step(.05,{x:gate.a+gate.u*gate.len*i/100,z:gate.b+gate.v*gate.len*i/100,yaw:gate.yaw})
  const aside=(n:number,off:number)=>({x:k.a+k.u*n-k.v*off,z:k.b+k.v*n+k.u*off,yaw:k.yaw})
  for(let i=1;i<=100;i++)wide.step(.05,aside((k.len+20)*i/100,12*Math.min(1,i/40)))
  assert.equal(wide.invalid,'');assert.equal(wide.passed,turn);assert.ok(wide.astray>0)
  for(let i=0;i<90&&!wide.stranded;i++)wide.step(.05,aside(k.len+20,12))
  assert.ok(wide.stranded)
  const back=wide.rejoin(free)
  assert.ok(Math.hypot(back.x-k.x,back.z-k.z)<=k.len&&free(back))
  wide.resume(back)
  assert.equal(wide.stranded,false)
  wide.step(.05,{...back,x:back.x+k.u*.5,z:back.z+k.v*.5})
  assert.equal(wide.invalid,'');assert.equal(wide.astray,0)
})

test('a stranded car always gets a free spot on every leg',()=>{
  const p=new Player(packedWorld.world),free=({x,z,yaw}:{x:number;z:number;yaw:number})=>p.free(x,z,true,yaw)
  for(const [i,g] of loop.entries())for(let d=0;d<=g.len;d+=4){
    const lap=new Lap()
    lap.passed=i;lap.distance=g.distance-g.len+d
    assert.ok(free(lap.rejoin(free)),'leg '+i+' at '+d)
  }
})

test('a careless driver finishes the Myru lap with a slower time',()=>{
  const p=new Player(packedWorld.world),lap=new Lap(),dt=1/60,hits=impacts()
  Object.assign(p,grid,{drive:true,sport:true,y:p.world.ground(grid.x,grid.z,undefined,true)})
  // Flat out towards the next gate, a token brake just before it, and reverse when stuck.
  let returns=0,still=0,back=0
  while(lap.gate&&!lap.invalid){
    const g=lap.gate,off=Math.atan2(g.x-p.x,p.z-g.z)-p.yaw,turn=Math.atan2(Math.sin(off),Math.cos(off))
    const near=Math.hypot(g.x-p.x,g.z-p.z)<14
    still=back<=0&&Math.abs(p.speed)<.5?still+dt:0
    back=still>1?1.5:back-dt
    p.tick(dt,back>0?-1:near&&p.speed>9?-1:1,back>0?0:Math.max(-1,Math.min(1,turn*3)),false,false,false)
    if(hits(p.impact))lap.hit()
    lap.step(dt,p)
    if(lap.stranded){
      const pose=lap.rejoin(({x,z,yaw})=>p.free(x,z,true,yaw))
      Object.assign(p,pose);p.board(p.model);lap.resume(pose);returns++
    }
  }
  console.log('careless lap',lap.elapsed,'hits',lap.hits,'returns',returns,'passed',lap.passed)
  assert.equal(lap.invalid,'')
  assert.equal(lap.passed,loop.length)
  assert.ok(lap.hits+returns>0,'this driver was supposed to make mistakes')
})

test('community gates follow the selected streets and stay separate from the cup',()=>{
  const world=packedWorld.world
  const course=buildCourse(world,{kind:'race',stops:[[710,-298],[898.68,-145.35],[750,35]],pace:12,rain:true})!
  assert.ok(course)
  const race=new Race(course)
  assert.equal(race.course.weather,'Rain')
  assert.equal(race.course.pace,12)
  assert.ok(race.gates.some(g=>Math.hypot(g.x-898.68,g.z+145.35)<.1))
  assert.ok(race.gates.every(g=>g.len>0&&g.len<=106))
  race.elapsed=0
  for(const g of race.gates)race.frame(.1,g.x,g.z)
  assert.ok(race.result().seconds)
  assert.equal(new Race(0).course.laps,2)
})
