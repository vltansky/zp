import assert from 'node:assert/strict'
import {test} from 'node:test'
import {cardDue,parseShown} from '../src/daily/card.ts'
import {dayMoney,daysOf,idOf,kyivDay,payOf,prizeDay,streak} from '../src/daily/calendar.ts'
import {eveOf,evening,evePay,startOn,wait} from '../src/daily/evening.ts'
import {Round} from '../src/daily/errandRun.ts'
import {borrowed,taskOf,tasks,type Errand} from '../src/daily/tasks.ts'
import {missions} from '../src/games/missions.ts'
import {Progress,storageKey} from '../src/games/progress.ts'
import {length,route} from '../src/games/route.ts'
import {distance,isDrive} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {colours} from '../src/palette.ts'
import {paintOpen} from '../src/paintLock.ts'
import {playerStore} from '../src/playerSave.ts'
import {roadPilot} from './gamePilots.ts'
import {packedWorld} from './packedWorld.ts'

const {world}=packedWorld
const errands=tasks.filter((t):t is Errand=>!borrowed(t))
const at=(time:string)=>kyivDay(Date.parse(time))

test('the day changes at midnight in Kyiv, in winter and in summer',()=>{
  assert.equal(at('2027-01-02T21:59Z')+1,at('2027-01-02T22:00Z'))
  assert.equal(at('2027-07-02T20:59Z')+1,at('2027-07-02T21:00Z'))
  assert.equal(idOf(at('2027-01-02T12:00Z')),'day-2027-01-02')
})

test('a streak forgives one missed day, not two, and the longest stays',()=>{
  assert.deepEqual(streak([],10),{count:0,longest:0,done:false})
  assert.deepEqual(streak([8,9],10),{count:2,longest:2,done:false})
  assert.deepEqual(streak([6,8,10],10),{count:3,longest:3,done:true})
  assert.deepEqual(streak([1,2,3,7],8),{count:1,longest:3,done:false})
  assert.deepEqual(streak([1,2,3],6),{count:0,longest:3,done:false})
  assert.deepEqual(streak([9,99],10),{count:1,longest:1,done:false})
  assert.deepEqual([0,1,2,7,30].map(payOf),[100,100,120,220,220])
})

test('done days are saved with the other results and pay once',()=>{
  const store=new Map<string,string>(),memory={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)}}
  const progress=new Progress(missions,()=>memory)
  assert.equal(progress.bank(idOf(10),100).added,100)
  assert.equal(progress.bank(idOf(10),100).added,0)
  progress.bank(idOf(11),120)
  const again=new Progress(missions,()=>memory)
  assert.deepEqual(daysOf(again.results),[10,11])
  assert.equal(dayMoney(again.results),220)
  assert.ok(store.has(storageKey))
})

test('the coral paint opens with the seventh day and stays after a break',()=>{
  const coral=colours.findIndex(c=>c.id==='coral')+1,store=new Map<string,string>(),before=playerStore.getItem
  assert.equal(coral,colours.length,'other players read the place in the list, so only append')
  assert.equal(colours[coral-1].streak,prizeDay)
  playerStore.getItem=k=>store.get(k)??null
  try{
    const save=(days:number[])=>store.set(storageKey,JSON.stringify({v:1,best:Object.fromEntries(days.map(d=>[idOf(d),{stars:0,pay:100}]))}))
    save([1,2,3,4,5,6]);assert.ok(!paintOpen(coral,1e8));assert.ok(paintOpen(coral,1e9),'administrators have every colour')
    save([1,2,3,4,5,6,8]);assert.ok(paintOpen(coral,0))
    assert.ok(paintOpen(0,0)&&paintOpen(1,0))
  }finally{playerStore.getItem=before}
})

test('the card comes three times a day at most and not after a refusal',()=>{
  assert.deepEqual(parseShown('{"day":5,"times":2}',5),{day:5,times:2})
  for(const raw of [null,'','null','[]','{"day":4,"times":3,"off":true}'])assert.deepEqual(parseShown(raw,5),{day:5,times:0})
  assert.ok(cardDue({day:5,times:2},false))
  assert.ok(!cardDue({day:5,times:3},false)&&!cardDue({day:5,times:0,off:true},false)&&!cardDue({day:5,times:0},true))
})

test('two weeks of different tasks, and the borrowed ones are open to a beginner',()=>{
  assert.equal(new Set(tasks.map(t=>t.id)).size,tasks.length)
  assert.deepEqual(new Set(Array.from({length:tasks.length},(_,i)=>taskOf(20820+i))),new Set(tasks))
  for(const t of tasks)if(borrowed(t)){
    const m=missions.find(x=>x.id===t.mission)
    assert.ok(m,t.mission)
    assert.equal(t.title,m.title)
  }
})

test('every errand runs between free kerbs along legal roads',()=>{
  const p=new Player(world)
  for(const e of errands){
    let from=e.start
    for(const s of e.stops){
      const {edge,d}=world.street(...s.p,false,true)
      assert.ok(edge&&isDrive(edge.r)&&d<edge.r.w/2,s.name+' is '+d+' m off the road')
      const yaw=Math.atan2(edge.b[0]-edge.a[0],edge.a[1]-edge.b[1])
      assert.ok(p.free(...s.p,true,yaw),s.name+' is blocked')
      const path=route(world,from,s.p)
      assert.ok(path,e.id+': no way to '+s.name)
      const kerb=path.at(-1)===s.p?path.at(-2)!:path.at(-1)!
      assert.ok(distance(kerb,s.p)<3.2,s.name+' lies '+distance(kerb,s.p)+' m from the end of its route')
      // One-way streets lead around Festyvalna Square.
      assert.ok(length(path)<Math.max(1000,distance(from,s.p)*2.2+400),s.name+' is a detour')
      from=s.p
    }
  }
})

test('the real car does every errand in a few minutes',()=>{
  for(const e of errands){
    const p=new Player(world),round=new Round(e),dt=1/60,first=route(world,e.start,e.stops[0].p)!
    p.place({id:'game',name:'',current:'',note:'',p:e.start,target:first.find(q=>distance(q,first[0])>3)!})
    assert.ok(p.toggle('opening'),e.id+' has no lane to start in')
    let drive=roadPilot(world,route(world,[p.x,p.z],round.stop.p)!,5.5),event:ReturnType<Round['frame']>
    while(event!=='done'&&round.elapsed<600){
      const {f,s}=drive(p,dt)
      assert.notEqual(p.tick(dt,f,s,false,false,false),'rescued',e.id+' left the bank')
      event=round.frame(dt,p.x,p.z,p.speed)
      if(event==='there')drive=roadPilot(world,route(world,[p.x,p.z],round.stop.p)!,5.5)
    }
    console.log(e.id,event,round.elapsed.toFixed(0)+' s')
    assert.equal(event,'done',e.id+' stuck at '+p.x.toFixed(0)+','+p.z.toFixed(0))
  }
})

test('the evening match starts at 20:00 in Kyiv all year, and its evening ends after an hour',()=>{
  const time=(t:string)=>Date.parse(t)
  assert.equal(startOn(at('2027-01-02T12:00Z')),time('2027-01-02T18:00Z'))
  assert.equal(startOn(at('2027-07-02T12:00Z')),time('2027-07-02T17:00Z'))
  // The nights when the clock changes.
  assert.equal(startOn(at('2027-03-28T12:00Z')),time('2027-03-28T17:00Z'))
  assert.equal(startOn(at('2027-10-31T12:00Z')),time('2027-10-31T18:00Z'))
  assert.deepEqual(evening(time('2027-01-02T17:50Z')),{day:at('2027-01-02T12:00Z'),start:time('2027-01-02T18:00Z'),left:600_000,live:false,today:true})
  assert.ok(evening(time('2027-01-02T19:00Z')).live)
  const later=evening(time('2027-01-02T19:06Z'))
  assert.ok(!later.live&&!later.today);assert.equal(later.start,time('2027-01-03T18:00Z'))
  assert.equal(wait(600_000),'через 10 хв');assert.equal(wait(7_500_000),'через 2 год 5 хв');assert.equal(wait(3_600_000),'через 1 год')
})

test('the evening pays once, and a win after a lost match adds the difference',()=>{
  const progress=new Progress(missions),id=eveOf(10)
  assert.equal(progress.bank(id,evePay.played).added,150)
  assert.equal(progress.bank(id,evePay.won).added,150)
  assert.equal(progress.bank(id,evePay.played).added,0)
  assert.deepEqual(daysOf(progress.results),[],'an evening is no day of the streak')
  assert.equal(dayMoney(progress.results),300)
})
