import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,pitch,step,type Input} from '../src/fiveaside/rules.ts'
import {bot} from '../src/fiveaside/bots.ts'

const none:Input={u:0,v:0,sprint:false,pass:false,tackle:false,shoot:0}
function play(seed:number,seconds=300,each?:(m:Match)=>(Input|undefined)[]){
  const m=new Match({seed,bots:bot,seconds})
  const count:Record<string,number>={}
  let longest=0,since=0
  for(let i=0;i<60*(seconds*3)&&m.phase!=='full';i++){
    m.advance(each?.(m)??[])
    for(const h of m.happenings.splice(0))count[h.kind]=(count[h.kind]??0)+1
    for(const o of [...m.men,m.ball])assert.ok(Number.isFinite(o.u+o.v+o.vu+o.vv),'finite')
    for(const o of m.men)assert.ok(Math.abs(o.u)<=pitch.side&&Math.abs(o.v)<=pitch.half,'inside the boards')
    // A loose ball nobody wants would stop the game.
    since=m.owner===undefined&&m.phase==='play'?since+step:0
    longest=Math.max(longest,since)
  }
  return {m,count,longest}
}

test('bots play whole matches: goals at both ends, no endless loose ball',()=>{
  const all=[1,2,3,4,5,6].map(s=>play(s)),goals=all.map(a=>a.m.score[0]+a.m.score[1]),sum=(k:string)=>all.reduce((s,a)=>s+(a.count[k]??0),0)
  for(const a of all){
    assert.equal(a.m.phase,'full');assert.equal(a.m.clock,300)
    assert.equal(a.count.goal??0,a.m.score[0]+a.m.score[1]);assert.ok(a.longest<6,'loose for '+a.longest)
  }
  const mean=goals.reduce((a,b)=>a+b)/all.length
  assert.ok(mean>2&&mean<10,'goals per match '+mean)
  assert.ok(all.some(a=>a.m.score[0])&&all.some(a=>a.m.score[1]))
  for(const k of ['pass','shot','save','tackle'])assert.ok(sum(k)>all.length*5,k+' '+sum(k))
})
test('the same seed gives the same match',()=>{
  const a=play(7,60).m,b=play(7,60).m,c=play(8,60).m
  assert.deepEqual([a.score,a.ball,a.men],[b.score,b.ball,b.men]);assert.notDeepEqual(a.ball,c.ball)
})
/** A person with the ball in front of an open goal; everyone else far away. */
function alone(){
  const m=new Match({seed:3,bots:()=>none})
  m.seat(4,true)
  while(m.phase!=='play')m.advance([])
  m.men.forEach((o,i)=>{if(i!==4){o.u=(i%2?-1:1)*12;o.v=-15+i}})
  Object.assign(m.men[4],{u:0,v:11,fu:0,fv:1,vu:0,vv:0})
  Object.assign(m.ball,{u:0,v:11.5});m.owner=4;m.happenings=[]
  return m
}
const give=(m:Match,c:Partial<Input>,seconds:number)=>{
  for(let i=0;i<seconds*60;i++){const p:(Input|undefined)[]=[];p[4]={...none,...c,...i?{pass:false,tackle:false,shoot:0}:{}};m.advance(p)}
}
test('a person shoots at the goal, the stick picks the corner, the goal is theirs',()=>{
  const m=alone()
  give(m,{u:1,v:.2,shoot:.4},.25)
  assert.ok(m.ball.u>.4,'to the right corner');give(m,{},1)
  assert.deepEqual(m.score,[1,0]);assert.equal(m.men[4].tally.goals,1);assert.equal(m.lastGoal?.own,false)
})
test('a pass finds the team mate in that direction and counts once it arrives',()=>{
  const m=alone()
  Object.assign(m.men[2],{u:7,v:8,vu:0,vv:0});Object.assign(m.men[3],{u:-7,v:8})
  give(m,{u:1,v:-.3,pass:true},1.2)
  assert.equal(m.owner,2);assert.equal(m.men[4].tally.passes,1)
})
test('a tackle from the front wins the ball, and team mates cannot be tackled',()=>{
  let won=0
  for(let seed=0;seed<40;seed++){
    const m=new Match({seed,bots:()=>none})
    m.seat(4,true)
    while(m.phase!=='play')m.advance([])
    for(const [i,o] of m.men.entries()){o.u=12;o.v=i-5}
    Object.assign(m.men[9],{u:0,v:5,fu:0,fv:-1});Object.assign(m.men[4],{u:0,v:3,fu:0,fv:1});m.owner=9;Object.assign(m.ball,{u:0,v:4.5})
    give(m,{tackle:true},.5)
    if(m.men[4].tally.tackles)won++
  }
  assert.ok(won>24&&won<40,won+' of 40')
  const m=alone()
  m.owner=3;Object.assign(m.men[3],{u:0,v:12.5,fu:0,fv:-1})
  give(m,{tackle:true},.5);assert.equal(m.owner,3)
})
test('a person who leaves the controls is played by a bot and gets the place back at once',()=>{
  const m=new Match({seed:5,bots:bot})
  m.seat(4,true)
  for(let i=0;i<60*9;i++)m.advance([])
  const from=[m.men[4].u,m.men[4].v]
  for(let i=0;i<60*10;i++)m.advance([])
  assert.ok(Math.hypot(m.men[4].u-from[0],m.men[4].v-from[1])>1,'the bot runs')
  m.advance([,,,,{...none,u:1}]);assert.equal(m.men[4].idle,0)
})
test('a full team of people can play against a full team',()=>{
  // Ten inputs made by the bots, sent in as people.
  const {m}=play(11,60,m=>m.men.map((o,i)=>{o.person=true;return {...bot(m,i)}}))
  assert.equal(m.phase,'full')
})
