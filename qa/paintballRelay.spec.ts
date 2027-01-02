import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {decode} from '../src/cityWire.ts'
import {fieldPoint} from '../src/paintball/field.ts'
import {aimAt,most,quiet,type Input} from '../src/paintball/rules.ts'
import {inputRow,placeFor,states,type Status,type Tick} from '../src/paintball/wire.ts'
import {setup,park,type Socket} from './rallyCity.ts'

const mine='&rally=1&football=1&paintball=1'
const ask=(s:Socket,act:string,game='paintball')=>s.say({type:game+'-request',act})
const status=(s:Socket,game='paintball')=>(s.last(game)??(s.welcome as unknown as Record<string,Status>)[game]) as unknown as Status
const ticks=(s:Socket)=>s.got.filter(e=>e.type==='paintball-tick') as unknown as Tick[]
/** A city where these people signed up in this order and the match is on. */
function match(t:TestContext,n:number){
  const city=setup(t),all=Array.from({length:n},()=>city.join(mine))
  for(const s of all)ask(s,'join')
  city.run(10_500)
  return {city,all}
}
function held(s:Socket,c:()=>Partial<Input>=()=>({})){let q=0;return ()=>s.say({type:'paintball-input',i:inputRow(++q,3,{...quiet,...c()},ticks(s).at(-1)?.t??0)})}

test('sign-up, ten places for people, and the queue comes on',t=>{
  const city=setup(t),all=Array.from({length:12},()=>city.join(mine))
  ask(all[0],'join')
  assert.equal(status(all[0]).phase,'gathering');assert.equal(status(all[0]).starts-city.now,60_000);assert.equal(status(all[0]).queue,0)
  for(const s of all.slice(1,11))ask(s,'join')
  city.run(10_600)
  const seats=all.slice(0,10).map(s=>status(s).seat!)
  assert.equal(new Set(seats).size,10);assert.equal(status(all[10]).queue,0);assert.equal(status(all[11]).queue,undefined)
  ask(all[2],'leave');city.run(600)
  assert.equal(status(all[10]).seat,seats[2]);assert.equal(status(all[2]).seat,undefined)
  assert.equal(placeFor(new Set([0,5,1])),6);assert.equal(placeFor(new Set([0,5]),[2,0]),6);assert.equal(placeFor(new Set(Array(10).keys())),undefined)
})
test('a page without the game hears nothing of it',t=>{
  const city=setup(t),a=city.join(mine),old=city.join('&rally=1&football=1')
  assert.equal((old.welcome as unknown as {paintball?:Status}).paintball,undefined)
  ask(a,'join');ask(old,'join');city.run(20_000)
  assert.equal(status(a).phase,'playing');assert.equal(status(a).people.length,1)
  assert.equal(old.got.filter(e=>e.type.startsWith('paintball')).length,0);assert.equal(old.closed,undefined)
})
test('one game at a time, and football comes first',t=>{
  const city=setup(t),a=city.join(mine),b=city.join(mine)
  ask(a,'join','football');ask(a,'join')
  assert.equal(status(a).queue,undefined,'a footballer does not join paintball')
  ask(b,'join');assert.equal(status(b).queue,0)
  ask(b,'join','football');assert.equal(status(b,'football').queue,1);assert.equal(status(b).queue,undefined)
})
test('one shoots the other: the relay moves, fires, paints and tells both',t=>{
  const {city,all:[a,b]}=match(t,2)
  const [i,j]=[status(a).seat!,status(b).seat!]
  assert.ok(i<most&&j>=most)
  const m=city.city.paintball.match!,idle=held(b)
  while(m.phase!=='play')city.run(100,idle)
  // The others stand far away, the two face to face.
  for(const [k,x] of m.men.entries())if(k!==i&&k!==j)Object.assign(x,{state:'bench'})
  const before=ticks(a).at(-1)!,walk=held(a,()=>({u:1}))
  city.run(600,()=>{walk();idle()})
  const moved=ticks(a).at(-1)!
  assert.ok(moved.m[i*5]-before.m[i*5]>120,'walked '+(moved.m[i*5]-before.m[i*5]));assert.ok(12-moved.a![0]<=3,'answered '+moved.a![0])
  const place=()=>{Object.assign(m.men[i],{u:-4,v:1,state:'in',left:0});Object.assign(m.men[j],{u:3,v:1,state:m.men[j].state==='out'?'out':'in'})}
  place()
  const [yaw,pitch]=aimAt(m.men[i],3,1,1.3);let q=100
  city.run(1500,()=>{a.say({type:'paintball-input',i:inputRow(++q,3,{...quiet,yaw,pitch,fire:true},ticks(a).at(-1)!.t)});idle()})
  assert.ok(ticks(a).some(k=>k.h?.some(h=>h[0]===0&&h[1]===i&&h[3]===j)),'the shooter hears of the hit')
  assert.ok(ticks(b).some(k=>states[k.m[j*5+4]]==='out'));assert.ok(ticks(b).some(k=>k.b?.some(x=>x[0]===i)),'and the other sees the ball')
  assert.ok(ticks(a).at(-1)!.y![0]>=1);assert.ok(ticks(b).at(-1)!.y![1]>=1)
})
test('the relay counts the balls: faster than the gun, or from another place, is impossible',t=>{
  const {city,all:[a]}=match(t,1),i=status(a).seat!,m=city.city.paintball.match!
  while(m.phase!=='play')city.run(50)
  const from=m.men[i].shots;let q=0
  // Six steps in every message and five messages where one is due.
  city.run(3000,()=>{for(let k=0;k<5;k++)a.say({type:'paintball-input',i:inputRow(++q,6,{...quiet,u:1,yaw:3,pitch:.6,fire:true},1e9)})})
  assert.ok(m.men[i].shots-from<=13,String(m.men[i].shots-from));assert.ok(m.men[i].lag<=0);assert.equal(a.closed,undefined)
  assert.ok(Math.hypot(m.men[i].vu,m.men[i].vv)<5.3)
})
test('spectators near the field get half the states, the rest none',t=>{
  const city=setup(t),a=city.join(mine),fan=city.join(mine),far=city.join(mine)
  const [x,z]=fieldPoint(0,16);park(fan,x,z,{model:-1});park(far,0,0,{model:-1})
  ask(a,'join');city.run(60_500);const n=ticks(fan).length;city.run(2000)
  assert.ok(Math.abs(ticks(fan).length-n-20)<=3,String(ticks(fan).length-n));assert.equal(ticks(fan)[0].a,undefined);assert.equal(ticks(far).length,0)
  ask(fan,'join');assert.equal(status(fan).seat,5)
})
test('a dropped player keeps the place for a while and comes back with new numbers',t=>{
  const {city,all:[a,b]}=match(t,2),key=(a.welcome as unknown as {resume:string}).resume,seat=status(a).seat,push=held(b,()=>({v:.3}))
  const old=held(a,()=>({u:1}));city.run(2000,()=>{old();push()})
  a.gone();city.run(5000,push)
  const back=city.join(mine+'&resume='+key)
  assert.equal(status(back).seat,seat);assert.equal(status(back).phase,'playing')
  const again=held(back,()=>({u:-1}));city.run(500,()=>{again();push()})
  assert.ok(ticks(back).at(-1)!.a![0]>0);assert.equal(ticks(back).at(-1)!.a![9],1)
  back.gone();city.run(21_000,push);assert.equal(status(b).people.length,1)
})
test('an idle person loses the place; without people the match ends',t=>{
  const {city,all:[a,b]}=match(t,2);let k=0
  const push=held(b,()=>({v:Math.sign(Math.sin(k++/20))}))
  city.run(56_000,push)
  assert.equal(status(a).seat,undefined);assert.ok(a.got.some(e=>(e as unknown as Status).lost==='idle'));assert.notEqual(status(b).seat,undefined)
  ask(b,'leave');city.run(600);assert.equal(status(b).phase,'idle');assert.equal(city.city.paintball.match,undefined)
})
test('a whole match ends with a score, and a waiting queue gets the next one',t=>{
  const {city,all:[a,b]}=match(t,2);let k=0
  const play=[held(a,()=>({v:Math.sin(k++/30)})),held(b,()=>({v:Math.sin(k/40)}))]
  let end:Tick|undefined
  for(let i=0;i<330&&status(a).phase==='playing';i++){city.run(1000,()=>play.forEach(f=>f()));end=ticks(a).at(-1)}
  assert.equal(status(a).phase,'over');assert.equal(end!.p,4);assert.equal(end!.y!.length,4)
  ask(b,'join');city.run(13_000);assert.equal(status(b).phase,'gathering');assert.equal(status(a).seat,undefined)
})
test('foreign shapes are refused',()=>{
  const row=inputRow(5,3,{u:.5,v:-1,yaw:7,pitch:-.2,fire:true,refill:false},88.4)
  assert.deepEqual(decode(JSON.stringify({type:'paintball-input',i:row})),{type:'paintball-input',i:[5,3,50,-100,717,-200,1,88]})
  for(const i of [[5,3,500,0,0,0,0,0],[0,3,0,0,0,0,0,0],[5,99,0,0,0,0,0,0],[5,3,0,0,0,0,0],[5,3,.5,0,0,0,0,0],[5,3,0,0,0,0,4,0],[5,3,0,0,0,0,0,null],'x'])assert.equal(decode(JSON.stringify({type:'paintball-input',i})),null)
  assert.equal(decode('{"type":"paintball-request","act":"win"}'),null)
})
test('a mistake in the match ends the match and leaves the city and football alone',t=>{
  const {city,all:[a,b]}=match(t,2)
  t.mock.method(console,'error',()=>{})
  city.city.paintball.match!.advance=()=>{throw Error('broken')}
  city.run(1000)
  assert.equal(status(a).phase,'idle');assert.equal(a.closed,undefined)
  ask(b,'join','football');assert.equal(status(b,'football').phase,'gathering');ask(a,'join');assert.equal(status(a).phase,'gathering')
})
