import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode} from '../src/cityWire.ts'
import {inside} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {bays,centre,inSquare,joinTime,limit,points,runTime,sliding,square} from '../src/rally/drift.ts'
import {aloneGap,cityGap,isRally,kindGap,phaseOf,readRally,resultTime,starterGap,type Rally,type RallyEvent} from '../src/rally/plan.ts'
import {ask,park,setup,type Socket} from './rallyCity.ts'
import {surveyWorld} from './surveyWorld.ts'

// Circles of 4 m with the tail out.
const slide=(s:Socket,at:number,more={})=>{
  const a=at/1000*2.5
  s.say({type:'pose',seq:++s.seq,x:centre[0]+4*Math.cos(a),y:40,z:centre[1]+4*Math.sin(a),yaw:1,model:0,jump:false,go:[8,6,2.5,0],...more})
}

test('the square on the wire is the surveyed car park',()=>{
  const area=surveyWorld.city.areas.find(a=>a.parking?.id===17636826)!
  const same=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1])<.02
  for(const p of square)assert.ok(area.p.some(q=>same(p,q)),`${p} is not on the map`)
  for(const p of area.p)assert.ok(square.some(q=>same(p,q)),`${p} is missing here`)
  for(let x=480;x<650;x+=7)for(let z=1470;z<1630;z+=7)assert.equal(inSquare(x,z),inside(x,z,square))
})

test('arrivals have enough free separate bays facing the middle',()=>{
  const p=new Player(surveyWorld.world)
  assert.ok(bays.length>=limit,`${bays.length} bays`)
  for(const [i,b] of bays.entries()){
    assert.ok(p.free(b.x,b.z,true,b.yaw),`bay ${i} at ${b.x},${b.z} is blocked`)
    for(const c of bays.slice(0,i))assert.ok(Math.hypot(b.x-c.x,b.z-c.z)>=5.9)
    const to=[b.x+Math.sin(b.yaw)*12,b.z-Math.cos(b.yaw)*12]
    assert.ok(Math.hypot(to[0]-centre[0],to[1]-centre[1])<Math.hypot(b.x-centre[0],b.z-centre[1]),`bay ${i} faces out`)
  }
})

test('only a held slide in the square counts',()=>{
  const p={x:centre[0],z:centre[1],model:0,go:[8,6,2,0] as [number,number,number,number]}
  assert.ok(sliding(p))
  assert.ok(sliding({...p,go:[8,-6,-2,0]}))
  assert.ok(!sliding({...p,go:[8,1.6,1,0]}),'cornering')
  assert.ok(!sliding({...p,go:[0,6,0,0]}),'pushed sideways')
  assert.ok(!sliding({...p,ghost:true}))
  assert.ok(!sliding({...p,model:-1}))
  assert.ok(!sliding({...p,x:0}))
  assert.ok(!sliding({...p,go:undefined}))
  assert.equal(points(p,1),60)
  assert.equal(points({go:[8,-12,0,0]},.5),60,'faster and wider pays more')
  assert.equal(points({go:[8,900,0,0]},1),150,'a changed game gains little')
})

test('the wire takes known requests only',()=>{
  assert.deepEqual(decode('{"type":"rally-request","kind":"drift","act":"join","x":1}'),{type:'rally-request',kind:'drift',act:'join'})
  assert.equal(decode('{"type":"rally-request","kind":"race","act":"join"}'),null)
  assert.equal(decode('{"type":"rally-request","kind":"drift","act":"win"}'),null)
  const r:Rally={type:'rally',kind:'drift',by:'Гість 1',starts:5,ends:9,people:1}
  assert.equal(readRally(r),r)
  for(const bad of [undefined,null,{},{...r,kind:'race'},{...r,ends:5},{...r,people:-1},{...r,people:undefined},{...r,place:'1'},{...r,taken:['1']},{...r,rank:-1},{...r,lead:['a']},{...r,top:[['a']]}])assert.equal(readRally(bad),undefined)
  assert.deepEqual([phaseOf(r,4),phaseOf(r,5),phaseOf({...r,over:8},8)],['gathering','running','over'])
})

test('the rally event guard picks up the full relay lifecycle without the welcome or city traffic',t=>{
  const c=setup(t),a=c.join()
  park(a);ask(a,'start')
  c.run(joinTime+600)
  ask(a,'start');ask(a,'leave')
  const messages:{type:string}[]=a.got
  const events:RallyEvent[]=messages.filter(isRally)
  assert.deepEqual([...new Set(events.map(e=>e.type))],['rally','rally-progress','rally-wait','rally-clear'])
})

test('one player starts in the square, others join until it begins',t=>{
  const c=setup(t),a=c.join(),b=c.join()
  assert.equal(a.welcome.rally,true)
  assert.equal(a.welcome.rallyState,undefined)
  ask(a,'start')
  assert.equal(a.last('rally'),undefined,'no position yet')
  park(a,0,0);ask(a,'start')
  park(a,centre[0],centre[1],{model:-1});ask(a,'start')
  assert.equal(a.last('rally'),undefined,'away or on foot')
  park(a);ask(a,'start')
  const r=b.last('rally') as Rally
  assert.deepEqual(r,{type:'rally',kind:'drift',by:a.name,starts:c.now+joinTime,ends:c.now+joinTime+runTime,people:1})
  assert.equal(a.last('rally')!.place,0)
  ask(b,'join')
  assert.deepEqual([b.last('rally')!.people,b.last('rally')!.place],[2,1],'the answer comes at once')
  c.run(600)
  assert.deepEqual([a.last('rally')!.people,a.last('rally')!.place],[2,0])
  // A player who connects now gets the same card and can still join.
  const late=c.join()
  assert.deepEqual([late.welcome.rallyState!.people,late.welcome.rallyState!.place],[2,undefined])
  // A second start is a join.
  park(late);ask(late,'start')
  assert.equal(late.last('rally')!.place,2)
  c.run(joinTime)
  const d=c.join()
  assert.equal(d.welcome.rallyState!.people,3)
  ask(d,'join')
  assert.equal(d.last('rally')!.place,undefined,'too late')
  ask(d,'start')
  assert.equal(d.last('rally-wait')!.until,r.ends+kindGap)
  ask(d,'start','checkpoints')
  assert.equal(d.last('rally-wait')!.until,r.ends+cityGap)
  assert.ok([a,b,late,d].every(s=>!s.closed))
})

test('each player scores alone, hears the standings, and the best one wins when time is up',t=>{
  const c=setup(t),a=c.join(),b=c.join(),idle=c.join()
  for(const s of [a,b,idle])park(s)
  ask(a,'start');ask(b,'join');ask(idle,'join')
  c.run(joinTime)
  c.run(4000,()=>slide(a,c.now))
  const one=a.last('rally-progress')!
  assert.ok(Math.abs(one.mine!-235)<20,`${one.mine}`)
  assert.ok(Number.isInteger(one.mine))
  assert.deepEqual([one.rank,one.lead,one.people],[1,[a.name,one.mine],3])
  const other=b.last('rally-progress')!
  assert.deepEqual([other.mine,other.rank,other.lead],[0,undefined,one.lead],'no place without a point')
  c.run(8000,()=>slide(b,c.now))
  assert.deepEqual([a.last('rally-progress')!.rank,b.last('rally-progress')!.rank],[2,1])
  // Speed that the positions do not confirm earns nothing.
  const before=a.last('rally-progress')!.mine!
  c.run(2000,()=>a.say({type:'pose',seq:++a.seq,x:centre[0],y:40,z:centre[1],yaw:0,model:0,jump:false,go:[8,6,2,0]}))
  assert.ok(a.last('rally-progress')!.mine!-before<60)
  assert.equal(a.last('rally')!.over,undefined,'it lasts the whole time')
  c.run(runTime)
  const end=b.last('rally') as Rally
  assert.equal(end.over,end.ends)
  assert.deepEqual(end.top!.map(s=>s[0]),[b.name,a.name],'the idle one is not in the top')
  assert.deepEqual([end.rank,end.mine],[1,end.top![0][1]])
  assert.deepEqual([a.last('rally')!.rank,idle.last('rally')!.rank],[2,undefined])
  assert.equal(readRally(end),end)
  assert.ok(a.count('rally-progress')<=runTime/500+1,'two updates a second at most')
  c.run(resultTime+200)
  assert.equal(c.join().welcome.rallyState,undefined)
})

test('the starter can leave or lose the connection',t=>{
  const c=setup(t),a=c.join(),b=c.join()
  park(a);park(b)
  ask(a,'start');ask(b,'join')
  a.gone()
  const again=c.join('&rally=1&resume='+a.welcome.resume)
  assert.deepEqual([again.welcome.rallyState!.people,again.welcome.rallyState!.place],[2,0],'the name keeps the place')
  again.gone()
  ask(b,'leave')
  ask(b,'join')
  c.run(joinTime)
  const back=c.join('&rally=1&resume='+again.welcome.resume)
  assert.equal(back.name,a.name)
  c.run(600)
  assert.ok(back.last('rally-progress'))
  ask(back,'leave')
  assert.equal(back.last('rally')!.place,undefined)
  c.run(600)
  assert.equal(b.last('rally-progress')!.people,1)
  ask(b,'leave')
  assert.ok(b.last('rally-clear'),'nobody left')
  assert.equal(c.join().welcome.rallyState,undefined)
})

test('a rally nobody waits for is cancelled',t=>{
  const c=setup(t),a=c.join(),b=c.join()
  park(a);ask(a,'start')
  a.gone()
  c.run(joinTime+100)
  assert.ok(b.last('rally-clear'))
  assert.equal(b.count('rally-progress'),0)
})

// Each setup mocks Date.now. Stacking mocks in one test leaks its clock to the next pooled spec.
test('the first welcome after an empty city settles the expired rally',t=>{
  const d=setup(t),e=d.join()
  park(e);ask(e,'start')
  e.gone()
  clearInterval(d.city.timer)
  d.idle(joinTime+runTime+1000)
  assert.equal(d.join('&rally=1&resume='+e.welcome.resume).welcome.rallyState,undefined)
})

test('the city rests after a rally and one player cannot start each of them',t=>{
  const c=setup(t),a=c.join(),b=c.join()
  park(a);park(b)
  ask(a,'start')
  c.run(joinTime+runTime+100)
  const over=b.last('rally')!.over!
  // Another kind may follow soon, the same one only later.
  ask(b,'start','checkpoints')
  assert.equal(b.last('rally-wait')!.until,over+cityGap)
  ask(b,'start')
  assert.equal(b.last('rally-wait')!.until,over+kindGap)
  c.run(cityGap)
  ask(a,'start','checkpoints')
  assert.equal(a.last('rally-wait')!.until,over+starterGap)
  ask(b,'start','checkpoints')
  assert.deepEqual([b.last('rally')!.by,b.last('rally')!.kind],[b.name,'checkpoints'])
  // Starting and dropping it again does not buy another start.
  ask(b,'leave')
  c.run(10000)
  const before=b.count('rally')
  ask(b,'start','checkpoints')
  assert.equal(b.count('rally'),before)
  assert.ok(b.last('rally-wait')!.until!>c.now)
})

test('a lone player can try again soon',t=>{
  const c=setup(t),a=c.join()
  park(a);ask(a,'start')
  c.run(joinTime+runTime+aloneGap+200)
  ask(a,'start')
  assert.equal(a.count('rally-wait'),0)
  assert.equal(a.last('rally')!.over,undefined)
})

test('older clients hear nothing and a flood of requests is dropped',t=>{
  const c=setup(t),a=c.join(),old=c.join('')
  assert.equal(old.welcome.rally,undefined)
  assert.ok(!('rallyState' in old.welcome))
  park(a);ask(a,'start')
  c.run(joinTime+2000,()=>slide(a,c.now))
  ask(old,'join')
  assert.equal(old.got.some(e=>e.type.startsWith('rally')),false)
  const count=a.got.length
  for(let i=0;i<20;i++)ask(a,'join')
  assert.ok(a.got.length-count<=6)
  assert.equal(a.closed,undefined)
})

test('a full rally turns the next player away',t=>{
  const c=setup(t),a=c.join()
  park(a);ask(a,'start')
  for(let i=1;i<limit;i++)ask(c.join(),'join')
  c.run(600)
  assert.equal(a.last('rally')!.people,limit)
  const extra=c.join()
  ask(extra,'join')
  assert.equal(extra.last('rally')!.place,undefined)
})

test('the car of free driving can hold a slide in the contest',()=>{
  const score=(contest:boolean)=>{
    const p=new Player(surveyWorld.world)
    Object.assign(p,bays[0],{drive:true,sport:true,natural:true,contest})
    p.y=p.world.ground(p.x,p.z,undefined,true)
    let brake=0,sum=0
    for(let t=0;t<runTime/1000;t+=1/60){
      if(t>1.3&&brake<=-.25&&(p.speed>11||!p.driftingFor&&p.speed>8.3))brake=.2
      brake-=1/60
      p.tick(1/60,1,1,false,brake>0)
      const pose={x:p.x,z:p.z,model:0,go:[p.speed,p.side,0,0] as [number,number,number,number]}
      if(sliding(pose))sum+=points(pose,1/60)
    }
    return sum
  }
  assert.ok(score(true)>2000,`${score(true)}`)
  assert.ok(score(false)<500,'the road tune slides now, so the contest needs no tune of its own')
})
