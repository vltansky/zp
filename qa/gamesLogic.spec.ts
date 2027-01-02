import assert from 'node:assert/strict'
import {grounds} from '../src/games/search.ts'
import {test} from 'node:test'
import {Crane,barge,box,crane,shifts} from '../src/games/crane.ts'
import {Kiosk,days,menu,people,type Food} from '../src/games/kiosk.ts'
import {Cargo,Trip,rounds} from '../src/games/delivery.ts'
import {courses,races} from '../src/games/race.ts'
import {missions} from '../src/games/missions.ts'
import {Progress,parse,payOf,starsOf,storageKey} from '../src/games/progress.ts'
import {gameHost} from '../src/games/host.ts'
import {createDesk} from '../src/games/index.ts'
import {pursuits} from '../src/games/chase.ts'
import {Drive,shifts as runs} from '../src/games/shift.ts'
import {FreeShift,circle,fare,moods,seats} from '../src/games/freeShift.ts'
import {shiftMeter} from '../src/games/shiftSteps.ts'
import {yards} from '../src/games/valet.ts'
import type {Game,Kind,Result} from '../src/games/types.ts'
import {cranePilot,kioskPilot} from './gamePilots.ts'

const still={x:0,y:0,lift:0,act:false}

test('the free load swings, dies down and never gains energy at 20 to 120 Hz',()=>{
  for(const hz of [20,30,60,120])for(const base of shifts){
    const c=new Crane({...base,wind:0}),peaks:number[]=[]
    c.u+=2.5
    let max=0
    for(let t=0;t<40;t+=1/hz){
      c.frame(1/hz,still)
      max=Math.max(max,c.sway)
      if(Math.floor((t+1/hz)/8)>Math.floor(t/8)){peaks.push(max);max=0}
    }
    assert.ok(peaks.every((p,i)=>!i||p<peaks[i-1]),hz+' Hz '+peaks)
    assert.ok(peaks[0]<=2.5+1e-9&&c.sway<.35)
  }
})
test('the same hands move the load the same way at every frame rate',()=>{
  const run=(hz:number)=>{
    const c=new Crane(shifts[1])
    for(let i=0;i<20*hz;i++){const t=i/hz;c.frame(1/hz,{x:t<4?-1:0,y:t>3&&t<6?1:0,lift:t>5&&t<6?-1:0,act:false})}
    return c
  }
  const fine=run(120)
  for(const hz of [20,30,60]){
    const c=run(hz)
    assert.ok(Math.hypot(c.u-fine.u,c.v-fine.v)<.12,hz+' Hz drifts '+Math.hypot(c.u-fine.u,c.v-fine.v))
    assert.ok(Math.abs(c.hook-fine.hook)<.2)
  }
})
test('hard and jerky input keeps the crane finite and inside its limits',()=>{
  const c=new Crane({...shifts[1],limit:1e6,wind:1})
  let n=0
  for(let i=0;i<60*240;i++){
    const k=Math.floor(i/37)
    c.frame(i%11?1/60:.25,{x:k%3-1,y:k%5>2?1:-1,lift:k%2?1:-1,act:i%53===0})
    n=Math.max(n,c.sway)
    assert.ok([c.u,c.v,c.du,c.dv,c.hook,c.phi,c.radius].every(Number.isFinite))
    assert.ok(c.radius>=crane.near&&c.radius<=crane.far)
  }
  assert.ok(n<14,'swing '+n)
  const total=c.pileMass+c.bucket+c.loaded+c.spilled
  assert.ok(total>=shifts[1].target*1.5-1e-6,'cargo vanished')
})
test('a container cannot be dropped from height, off its slot or through the hull',()=>{
  const c=new Crane(shifts[0]),l=c.loads[0]
  l.state='held';c.held=l;c.hook=6;c.u=0;c.v=barge.v
  assert.deepEqual(c.frame(0,{...still,act:true}),['high'])
  for(let i=0;i<600;i++)c.frame(1/60,{...still,lift:-1})
  assert.ok(c.hook-box.h>=barge.floor-1e-9)
  // Resting across the rim it lies higher than on the hold floor.
  assert.equal(c.support(0,barge.v+3),barge.rim)
})
test('a careful operator earns three stars on every shift',()=>{
  for(const [i,s] of shifts.entries())for(const hz of [20,60])for(const keys of [false,true]){
    const c=new Crane(s),pilot=cranePilot(c,keys)
    while(!c.finished)c.frame(1/hz,pilot(1/hz))
    assert.deepEqual(c.result().met,[true,true,true],'shift '+i+' at '+hz+' Hz'+(keys?' on keys: ':': ')+JSON.stringify(c.result().rows))
  }
})
test('one heap amidships is not an even load',()=>{
  const c=new Crane(shifts[1])
  c.hold=[0,0,30,0,0]
  assert.equal(c.trim,0);assert.ok(c.uneven)
  c.hold=[6,6,6,6,6];assert.ok(!c.uneven)
  c.hold=[12,9,6,3,0];assert.ok(c.uneven)
})

test('a calm hand serves every day in full, and an idle one fails without errors',()=>{
  for(const [i,d] of days.entries()){
    for(const pace of [.6,1.1]){
      const k=new Kiosk(d),pilot=kioskPilot(k,pace)
      while(!k.finished){pilot(1/30);k.frame(1/30)}
      assert.deepEqual(k.result().met,[true,true,true],'day '+i+' at '+pace+' s: '+JSON.stringify(k.result().rows))
    }
    const idle=new Kiosk(d)
    let t=0
    while(!idle.finished&&t<900){idle.frame(.1);t+=.1}
    assert.ok(idle.finished&&idle.lost===d.guests&&!idle.result().met[0])
  }
})
test('kiosk days are seeded, solvable from their menu and paid at the listed prices',()=>{
  for(const d of days){
    const play=()=>{const k=new Kiosk(d),p=kioskPilot(k,.8),log:string[]=[];while(!k.finished){p(1/60);for(const e of k.frame(1/60))log.push(e+k.elapsed.toFixed(2));}return {log,k}}
    const a=play(),b=play()
    assert.deepEqual(a.log,b.log)
    assert.ok(a.k.sales>=d.guests*Math.min(...d.foods.map(f=>menu[f].price)))
    assert.ok(d.need<=d.guests)
  }
})
test('a kiosk customer speaks in character and only about their own order',()=>{
  const said:[RegExp,Food][]=[[/пиріж/i,'pie'],[/квас/i,'kvass'],[/(^|\s)кав/i,'coffee'],[/шаурм/i,'shawarma']]
  assert.equal(new Set(people.map(p=>p.name)).size,people.length)
  for(const p of people)assert.ok(p.says.length&&p.says[0][1]===undefined,p.name+' needs a line for any order')
  for(const d of days){
    const k=new Kiosk(d),met=new Map<number,string>(),pilot=kioskPilot(k,.8)
    while(!k.finished){
      pilot(1/30);k.frame(1/30)
      for(const g of k.queue)if(g&&!met.has(g.id)){
        met.set(g.id,g.name)
        const p=people.find(q=>q.name===g.name)
        assert.ok(p&&p.woman===g.woman&&p.age===g.age&&p.says.some(([line])=>line===g.line),g.name+': '+g.line)
        for(const [word,food] of said)if(word.test(g.line))assert.ok(g.order.includes(food),g.name+' says «'+g.line+'» and orders '+g.order.join())
      }
    }
    assert.equal(met.size,d.guests)
    assert.equal(new Set(met.values()).size,d.guests,'nobody queues twice in one day')
  }
})
test('the first kiosk day tells what to do next, and following it serves everyone',()=>{
  const k=new Kiosk(days[0]),foods=Object.entries(menu) as [Food,(typeof menu)[Food]][]
  let t=0
  while(!k.finished&&t<900){
    const now=k.todo
    if(now.startsWith('Віддайте'))k.serve(k.nextGuest)
    else if(now.startsWith('Приготуйте'))k.cook(foods.find(([,d])=>now.endsWith(d.short))![0])
    k.frame(.5);t+=.5
  }
  assert.ok(k.finished&&k.result().met.every(Boolean),JSON.stringify(k.result().rows))
})
test('the grill burns what is forgotten and serving takes only what was ordered',()=>{
  const k=new Kiosk({...days[1],guests:1,likes:{shawarma:1,pie:0,kvass:0,coffee:0}})
  while(!k.queue[0]&&!k.queue[1]&&!k.queue[2])k.frame(.1)
  k.cook('shawarma');k.cook('shawarma');k.cook('shawarma')
  assert.ok(k.frame(.01).includes('busy'))
  for(let t=0;t<5.6;t+=.1)k.frame(.1)
  k.cook('shawarma');assert.deepEqual(k.tray,['shawarma'])
  for(let t=0;t<7;t+=.1)k.frame(.1)
  assert.equal(k.burnt,1)
  k.cook('pie');for(let t=0;t<1;t+=.1)k.frame(.1)
  k.serve(k.nextGuest)
  assert.deepEqual(k.tray,['pie']);assert.equal(k.served,1)
  k.frame(.1);assert.ok(k.finished)
})

test('a crash costs the same at 10 and 120 frames a second and hard braking costs nothing',()=>{
  const hit=(dt:number)=>{const c=new Cargo(rounds[0]);c.ride(12,0,3,0,dt);return c}
  assert.equal(hit(1/120).condition,hit(.1).condition)
  assert.equal(hit(.1).crashes,1)
  for(const dt of [1/120,1/60,.05,.1]){
    const c=new Cargo(rounds[0])
    let v=30
    while(v>0){const u=Math.max(0,v-15*dt);c.ride(v,0,u,0,dt);v=u}
    assert.equal(c.condition,1,'braking at '+dt)
  }
})
test('a cake minds hard corners, a bucket of apricots does not',()=>{
  const bend=(r:number)=>{
    const c=new Cargo(rounds[r]),dt=1/60
    for(let i=0;i<240;i++){const a=i*dt*.8,b=a+.8*dt;c.ride(16*Math.sin(a),16*Math.cos(a),16*Math.sin(b),16*Math.cos(b),dt)}
    return c.condition
  }
  assert.equal(bend(0),1);assert.ok(bend(1)<1&&bend(1)>.5,String(bend(1)))
})
test('a round ends delivered, late or with its cargo gone',()=>{
  const r=rounds[0],trip=new Trip(r)
  const [x,z]=r.stops[0].p
  assert.equal(trip.frame(.5,x,z,9),undefined)
  assert.equal(trip.frame(.5,x,z,0),undefined)
  assert.equal(trip.frame(.5,x,z,0),'delivered')
  const [u,v]=r.stops[1].p
  trip.frame(.5,u,v,0);assert.equal(trip.frame(.5,u,v,0),'delivered')
  const [a,b]=r.stops[2].p
  trip.frame(.5,a,b,0);assert.equal(trip.frame(.5,a,b,0),'done')
  assert.deepEqual(trip.result().met,[true,true,true])
  const late=new Trip(r);assert.equal(late.frame(r.limit+1,0,0,5),'late');assert.equal(starsOf(late.result()),0)
  const lost=new Trip(r);lost.cargo.condition=0;assert.equal(lost.frame(.1,x,z,0),'spoiled')
})

const result=(a:boolean,b:boolean,c:boolean):Result=>({met:[a,b,c],rows:[]})
const memory=(start?:string)=>{
  const data=new Map(start===undefined?[]:[[storageKey,start]])
  return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
}
test('damaged, foreign and newer records are safe',()=>{
  for(const text of [null,'','{','null','[]','{"v":1}','{"v":1,"best":7}','{"v":1,"best":{"yard-1":null,"port-1":{"stars":"3"}}}']){
    const p=new Progress(missions,()=>memory(text??undefined))
    assert.equal(p.money,0);assert.equal(p.total,0);assert.ok(p.unlocked('yard-1')&&!p.unlocked('yard-3'))
  }
  assert.deepEqual(parse('{"v":1,"best":{"a":{"stars":99,"pay":-4,"plays":2.7}}}').best.a,{stars:3,pay:0,plays:2})
  // Another tab may already run a later release. Its record stays untouched.
  const store=memory('{"v":2,"best":{}}'),p=new Progress(missions,()=>store)
  p.record(missions[0],result(true,true,true))
  assert.equal(p.stars(missions[0].id),3);assert.ok(!p.saved)
  assert.equal(store.data.get(storageKey),'{"v":2,"best":{}}')
})
test('the campaign plays on without storage and when it fills up',()=>{
  const blocked=new Progress(missions,()=>{throw Error('denied')})
  blocked.record(missions[0],result(true,false,false))
  assert.ok(blocked.unlocked('yard-3')&&!blocked.saved)
  const full=new Progress(missions,()=>({getItem:()=>null,setItem(){throw Error('quota')}}))
  full.record(missions[0],result(true,true,false))
  assert.equal(full.stars(missions[0].id),2)
})
test('stars open the next level of the same kind, replays keep the best and money never grows by grinding',()=>{
  const store=memory(),p=new Progress(missions,()=>store),a=missions.find(m=>m.id==='yard-1')!,b=missions.find(m=>m.id==='yard-3')!
  assert.equal(p.record(a,result(false,true,true)).stars,0)
  assert.ok(!p.unlocked(b.id))
  const first=p.record(a,result(true,false,false))
  const once=p.money
  assert.equal(once,payOf(a,1));assert.equal(first.added,once);assert.ok(p.unlocked(b.id))
  assert.equal(p.record(a,result(true,false,false)).added,0);assert.equal(p.money,once)
  assert.equal(p.record(a,result(true,true,true)).added,a.pay-once);p.record(a,result(false,false,false))
  assert.equal(p.stars(a.id),3);assert.equal(p.money,a.pay)
  const again=new Progress(missions,()=>store)
  assert.equal(again.money,a.pay);assert.equal(again.best(a.id)?.plays,5)
  // Cloud restore after open merges higher scores without wiping session gains.
  store.setItem(storageKey,JSON.stringify({v:1,best:{[b.id]:{stars:2,pay:payOf(b,2),plays:1}}}))
  again.reload()
  assert.equal(again.stars(a.id),3);assert.equal(again.stars(b.id),2);assert.equal(again.money,a.pay+payOf(b,2))
  // Stars of a task that was taken out count nowhere and lock nothing.
  const old=new Progress(missions,()=>memory('{"v":1,"best":{"port-1":{"stars":1,"pay":180,"plays":1},"port-2":{"stars":3,"pay":350,"plays":1}}}'))
  assert.equal(old.total,1);assert.equal(old.money,180);assert.ok(old.unlocked('port-3')&&!old.unlocked('port-2'))
  for(const m of missions)again.record(m,result(true,false,false))
  assert.ok(again.complete&&!again.next)
})

test('a shift counts the passengers and ends served, late or with an empty saloon',()=>{
  const r=runs[0],d=new Drive(r)
  let aboard=r.riders
  for(const [i,h] of r.halts.entries()){
    assert.equal(d.frame(1,...h.at,5),undefined);assert.equal(d.door,0,'the doors open on the move')
    let event:string|undefined,open=0
    for(let t=0;t<20&&!event;t+=.1){event=d.frame(.1,...h.at,0);open=Math.max(open,d.door)}
    aboard+=h.on-h.off
    assert.ok(aboard>=0&&aboard<=18,h.name+' has '+aboard+' aboard')
    assert.equal(d.riders,aboard);assert.equal(open,1);assert.equal(event,i<r.halts.length-1?'served':'done')
  }
  assert.equal(aboard,0,'somebody was left in the minibus');assert.deepEqual(d.result().met,[true,true,true])
  const late=new Drive(r);assert.equal(late.frame(r.limit+1,0,0,9),'late');assert.deepEqual(late.result().met,[false,false,false])
  const rough=new Drive(r);rough.cargo.condition=0;assert.equal(rough.frame(1,0,0,9),'walkout')
})

const dice=(seed:number)=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
// Stands at every stop until the doors close again, as a perfect driver would.
function calls(d:FreeShift,stops:number,each?:(event:string)=>void){
  for(let n=0;n<stops&&!d.walkout;){
    d.depart(500)
    for(let t=0;t<60;t+=.1){
      const event=d.frame(.1,...d.target,0)
      if(event){each?.(event);if(event==='served'||event==='trip'){n++;break}}
    }
  }
}
test('a free shift never overfills, empties at both ends and pays fare times calm',()=>{
  for(let seed=1;seed<40;seed++){
    const d=new FreeShift(dice(seed*7919))
    let paid=0
    calls(d,36,event=>{
      paid+=d.paid
      assert.ok(d.riders>=0&&d.riders<=seats,'seed '+seed+' has '+d.riders+' aboard')
      if(event==='trip')assert.equal(d.riders,0)
    })
    assert.equal(d.takings,paid);assert.equal(d.takings,(d.carried-d.riders)*fare,'a calm saloon pays in full')
  }
  const rough=new FreeShift(dice(3));rough.cargo.condition=.5;rough.off=6;rough.on=0;rough.depart(500)
  for(let t=0;t<20&&rough.leg===1;t+=.1)rough.frame(.1,...circle[1].at,0)
  assert.equal(rough.takings,6*fare*.5)
})
test('the first five trips of a free shift are all different and each asks for a faster one',()=>{
  for(let seed=1;seed<20;seed++){
    const d=new FreeShift(dice(seed*104729)),names=[d.mood.name],said:string[]=[]
    let pace=9
    calls(d,23,event=>{
      if(event==='served')said.push(d.say)
      if(event!=='trip')return
      if(names.length<5)names.push(d.mood.name)
      assert.ok(d.pace/d.mood.rush>pace);pace=d.pace/d.mood.rush
    })
    assert.equal(names[0],moods[0].name);assert.equal(new Set(names).size,5,names.join())
    assert.ok(said.every((s,i)=>s&&s!==said[i-1])&&new Set(said).size>10,'the same jokes again')
  }
})
test('a request pays off when the driver stops and costs calm when he does not',()=>{
  const asked=()=>{
    const d=new FreeShift(dice(11));d.depart(1e4)
    // Somebody asks within a few legs of any shift.
    for(let t=0;t<600;t+=.1){
      const e=d.frame(.1,0,0,10)
      if(e==='wish')return d
      if(t%60>59.8){const leg=d.leg;while(d.leg===leg)d.frame(.1,...d.halt.at,0);d.depart(1e4)}
    }
    throw Error('nobody asked')
  }
  const at:[number,number]=[50,0],way:[number,number]=[1,0]
  const good=asked(),riders=good.riders,before=good.takings
  good.ask({at,way});good.cargo.condition=.6;assert.ok(good.say&&good.target===at)
  let event:string|undefined
  for(let t=0;t<9&&!event;t+=.1)event=good.frame(.1,50,0,0)
  assert.equal(event,'let out');assert.equal(good.riders,riders-1);assert.ok(good.takings>before&&good.cargo.condition>.6);assert.ok(good.off<=good.riders)
  const bad=asked(),aboard=bad.riders,calm=bad.cargo.condition
  bad.ask({at,way})
  assert.equal(bad.frame(.1,45,0,12),undefined);assert.equal(bad.frame(.1,61,0,12),'missed')
  assert.equal(bad.riders,aboard);assert.ok(Math.abs(calm-bad.cargo.condition-.1)<1e-9);assert.equal(bad.spot,undefined)
  // No free kerb ahead: the passenger simply rides on.
  const none=asked();none.ask(undefined);assert.equal(none.target,none.halt.at)
})
test('a shift ends when the saloon runs out of patience, and what was earned stays',()=>{
  const d=new FreeShift(dice(5));calls(d,3);d.depart(100)
  const made=d.takings
  let event:string|undefined
  for(let t=0;t<200&&event!=='walkout';t+=.1)event=d.frame(.1,0,0,1)
  assert.equal(event,'walkout');assert.equal(d.riders,0);assert.equal(d.result().takings,made);assert.ok(made>0&&d.result().walkout)
  // An empty van has nobody to lose patience.
  const empty=new FreeShift(dice(5));empty.riders=0;empty.left=0
  for(let t=0;t<200;t+=.1)empty.frame(.1,0,0,0)
  assert.equal(empty.cargo.condition,1)
})
test('a free shift reports each step once and at the right moment',()=>{
  const sent:string[]=[],m=shiftMeter(s=>{sent.push(s)})
  m.shown();m.shown();m.start()
  const d=new FreeShift(dice(5)),until=(stops:number)=>{while(d.stops<stops)calls(d,1,e=>{if(e==='served'||e==='trip')m.served(d.stops,d.trip)})}
  until(2);assert.deepEqual(sent,['shown','start'])
  until(3);assert.deepEqual(sent,['shown','start','three-stops'])
  until(10);assert.equal(d.trip,2);assert.equal(sent.length,3)
  until(11);assert.equal(d.trip,3);assert.equal(sent.at(-1),'third-trip')
  assert.equal(m.end(d.result()),'finish')
  m.start();assert.equal(m.end({takings:0}),'quit')
  m.start();assert.equal(m.end({takings:40},true),'quit')
  m.start();assert.equal(m.end({takings:40,walkout:true}),'walkout');m.served(12,3)
  assert.deepEqual(sent,['shown','start','three-stops','third-trip','finish','again','quit','walkout'])
})
test('repeated free shifts add only what beats the best one, and count as no task',()=>{
  const store=memory(),p=new Progress(missions,()=>store)
  assert.deepEqual(p.bank('shift-free',120),{added:120,best:120})
  assert.deepEqual(p.bank('shift-free',90),{added:0,best:120})
  assert.deepEqual(p.bank('shift-free',150),{added:30,best:150})
  assert.equal(p.money,0);assert.equal(p.total,0);assert.ok(!p.complete)
  assert.deepEqual(parse(store.data.get(storageKey)).best['shift-free'],{stars:0,pay:150,plays:3})
  assert.equal(new Progress(missions,()=>store).best('shift-free')?.pay,150)
})

test('every step of the campaign points at a playable level with its own text',async()=>{
  const games:{[k in Kind]:{game:Game}}={race:await import('../src/games/raceRun.ts'),delivery:await import('../src/games/deliveryRun.ts'),valet:await import('../src/games/valetRun.ts'),
    crane:await import('../src/games/craneRun.ts'),kiosk:await import('../src/games/kioskRun.ts'),
    chase:await import('../src/games/chaseRun.ts'),shift:await import('../src/games/shiftRun.ts'),search:await import('../src/games/searchRun.ts')}
  const levels={race:courses,delivery:rounds,valet:yards,crane:shifts,kiosk:days,chase:pursuits,shift:runs,search:grounds}
  assert.equal(new Set(missions.map(m=>m.id)).size,missions.length)
  assert.equal(missions.length+races.length,Object.values(levels).reduce((s,l)=>s+l.length,0))
  assert.equal(new Set(missions.map(m=>m.kind+m.level)).size,missions.length)
  for(const m of [...missions,...races]){
    assert.ok(levels[m.kind][m.level],m.id)
    const {game}=games[m.kind],goals=game.goals(m.level)
    assert.equal(new Set(goals).size,3)
    const text=[m.title,m.who,m.place,m.win,m.lose,...m.intro,...goals,game.help(true,m.level),game.help(false,m.level)]
    assert.ok(text.every(t=>t.length>2&&!/[ыэъё—]/i.test(t)),m.id)
    // A dialogue is read on a phone between two games.
    assert.ok(m.intro.join(' ').length<330,m.id+' talks too long')
    assert.ok(m.pay>0&&m.pay%10===0)
  }
  assert.equal(typeof gameHost,'function');assert.equal(typeof createDesk,'function')
})
