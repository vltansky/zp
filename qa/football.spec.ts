import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {inputRow,placeFor,type Tick} from '../src/fiveaside/wire.ts'
import type {Status} from '../src/modes/wire.ts'
import type {Input} from '../src/fiveaside/rules.ts'
import {arenaCentre} from '../src/arenaPlan.ts'
import {decode} from '../src/cityWire.ts'
import {setup,park,type Socket} from './rallyCity.ts'

const none:Input={u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0}
const near='&rally=1&football=1'
const ask=(s:Socket,act:string)=>s.say({type:'football-request',act})
const status=(s:Socket)=>(s.last('football')??(s.welcome as unknown as {football:Status}).football) as unknown as Status
const ticks=(s:Socket)=>s.got.filter(e=>e.type==='football-tick') as unknown as Tick[]
function pitchside(s:Socket){park(s,arenaCentre[0]-36,arenaCentre[1],{model:-1});return s}
/** A city where these people signed up in this order and the match is on. */
function match(t:TestContext,n:number){
  const city=setup(t),all=Array.from({length:n},()=>city.join(near))
  for(const s of all)ask(s,'join')
  city.run(10_500)
  return {city,all}
}
const held=(s:Socket,c:Partial<Input>={})=>{let q=0;return ()=>s.say({type:'football-input',i:inputRow(++q,3,{...none,...c})})}

test('the first to sign up calls a countdown, and the first eight play',t=>{
  const city=setup(t),all=Array.from({length:10},()=>city.join(near))
  assert.equal(status(all[0]).phase,'idle')
  ask(all[0],'join')
  assert.equal(status(all[0]).phase,'gathering');assert.equal(status(all[0]).starts-city.now,60_000);assert.equal(status(all[0]).queue,0)
  for(const s of all.slice(1,9))ask(s,'join')
  city.run(600)
  assert.equal(status(all[9]).waiting,9,'others see the queue');assert.equal(status(all[9]).queue,undefined)
  assert.ok(status(all[8]).starts-city.now<=10_000,'eight people need no longer wait')
  city.run(10_000)
  const seats=all.slice(0,8).map(s=>status(s).seat!)
  assert.equal(new Set(seats).size,8);assert.ok(seats.every(i=>i%5),'bots keep goal')
  assert.equal(status(all[8]).seat,undefined);assert.equal(status(all[8]).queue,0,'first in the next queue')
  assert.equal(status(all[0]).people.length,8)
  // Somebody leaves and the queue comes on.
  ask(all[2],'leave');city.run(600)
  assert.equal(status(all[8]).seat,seats[2]);assert.equal(status(all[2]).seat,undefined)
})
test('everybody of a small city signed up: no minute of waiting, one on each side',t=>{
  const {all}=match(t,2)
  assert.deepEqual(all.map(s=>status(s).seat!<5),[true,false])
  assert.equal(placeFor(new Set([4,9,3])),8);assert.equal(placeFor(new Set([4,9]),[2,0]),8);assert.equal(placeFor(new Set([1,2,3,4,6,7,8,9])),undefined)
})
test('the relay plays the match with the players’ inputs and answers each',t=>{
  // The same match every time: nobody takes the ball or the legs off him here.
  t.mock.method(Math,'random',()=>.37)
  const {city,all:[a,b]}=match(t,2)
  const before=ticks(a).length
  city.run(1000)
  assert.ok(Math.abs(ticks(a).length-before-20)<=2,'twenty states a second')
  city.run(7000)
  assert.equal(ticks(a).at(-1)!.p,1,'play')
  const from=ticks(a).at(-1)!.m[9*5],push=held(b,{u:1}),other=held(a)
  city.run(800,()=>{push();other()})
  const last=ticks(b).at(-1)!
  assert.ok(last.m[9*5]-from>150||last.m[9*5]>1200,'ran to the right '+(last.m[9*5]-from))
  assert.ok(16-last.a![0]<=3,'answered '+last.a![0]);assert.equal(last.a![7],1)
  assert.ok(JSON.stringify(last).length<520,'size '+JSON.stringify(last).length)
  // A skipped or repeated number changes nothing.
  b.say({type:'football-input',i:[3,3,-100,0,0,0]})
  assert.equal(b.closed,undefined)
})
test('people near the arena watch at half the rate and cheer, the rest get nothing',t=>{
  const city=setup(t),a=city.join(near),fan=pitchside(city.join(near)),far=city.join(near),old=city.join()
  park(far,0,0,{model:-1});pitchside(old)
  ask(a,'join');city.run(60_500)
  city.run(2000)
  assert.ok(ticks(fan).length>=19&&ticks(fan).length<=28,String(ticks(fan).length));assert.equal(ticks(fan)[0].a,undefined)
  assert.equal(ticks(far).length,0);assert.equal(old.got.filter(e=>e.type.startsWith('football')).length,0)
  ask(fan,'cheer');ask(far,'cheer');ask(a,'cheer');city.run(200)
  assert.equal(ticks(a).reduce((n,k)=>n+(k.r??0),0),1)
  // A free place can be taken while the match runs.
  ask(fan,'join');assert.equal(status(fan).seat,9)
})
test('a dropped player keeps the place for a while, then it goes to the queue',t=>{
  const {city,all}=match(t,2),[a,b]=all
  const key=(a.welcome as unknown as {resume:string}).resume,seat=status(a).seat
  a.gone();city.run(5000)
  const back=city.join(near+'&resume='+key)
  assert.equal(status(back).seat,seat)
  const again=held(back,{u:-1})
  city.run(500,again)
  assert.ok(ticks(back).at(-1)!.a![0]>0,'numbers start over after a reconnect')
  // A page that comes back before the old connection is known to be dead.
  const twice=city.join(near+'&resume='+(back.welcome as unknown as {resume:string}).resume),more=held(twice,{u:1})
  city.run(500,more);assert.ok(ticks(twice).at(-1)!.a![0]>0)
  twice.gone();city.run(21_000)
  assert.equal(status(b).people.length,1)
})
test('an idle person loses the place, and a match without people ends',t=>{
  const {city,all:[a,b]}=match(t,2),push=held(b,{u:.5})
  city.run(56_000,push)
  assert.equal(status(a).seat,undefined);assert.ok(a.got.some(e=>(e as unknown as Status).lost==='idle'));assert.notEqual(status(b).seat,undefined)
  ask(b,'leave');city.run(600)
  assert.equal(status(b).phase,'idle');assert.equal(city.city.modes.get('football').match,undefined)
})
test('a whole match ends with a score, and a waiting queue gets the next one',t=>{
  const {city,all:[a,b]}=match(t,2),play=[held(a,{v:.4}),held(b,{v:-.4})]
  city.run(200_000,()=>play.forEach(f=>f()))
  const late=city.join(near)
  for(let i=0;i<200&&status(a).phase==='playing';i++)city.run(1000,()=>play.forEach(f=>f()))
  assert.equal(status(a).phase,'over');assert.equal(ticks(a).at(-1)!.p,4);assert.equal(ticks(a).at(-1)!.y!.length,5)
  ask(late,'join');ask(b,'join')
  city.run(13_000)
  assert.equal(status(late).phase,'gathering');assert.equal(status(late).queue,0);assert.equal(status(a).seat,undefined)
  city.run(31_000);assert.equal(status(late).phase,'playing')
})
test('foreign shapes are refused',()=>{
  const row=inputRow(5,3,{u:.5,v:-1,sprint:true,pass:false,tackle:true,shoot:.4})
  assert.deepEqual(decode(JSON.stringify({type:'football-input',i:row})),{type:'football-input',i:[5,3,50,-100,5,40]})
  for(const i of [[5,3,500,0,0,0],[0,3,0,0,0,0],[5,99,0,0,0,0],[5,3,0,0,0],[5,3,.5,0,0,0],'x'])assert.equal(decode(JSON.stringify({type:'football-input',i})),null)
  assert.equal(decode('{"type":"football-request","act":"win"}'),null)
})
test('a mistake in the match ends the match and leaves the city alone',t=>{
  const {city,all:[a,b]}=match(t,2)
  t.mock.method(console,'error',()=>{})
  city.city.modes.get('football').match!.advance=()=>{throw Error('broken')}
  city.run(1000)
  assert.equal(status(a).phase,'idle');assert.equal(a.closed,undefined)
  ask(b,'join');assert.equal(status(b).phase,'gathering')
})
