import {test} from 'node:test'
import assert from 'node:assert/strict'
import {card,faded,type Here} from '../src/rally/card.ts'
import {Course} from '../src/rally/course.ts'
import {spots} from '../src/rally/checkpointSpots.ts'
import {Invites,type Moment} from '../src/rally/invite.ts'
import type {Rally} from '../src/rally/plan.ts'

const here=(change:Partial<Here>={}):Here=>({view:'card',drives:false,inside:false,away:900,arrow:'↑',slides:false,hidden:false,touch:false,mine:0,name:n=>n||'Гравець',...change})
const gathering=(change:Partial<Rally>={}):Rally=>({type:'rally',kind:'drift',by:'Гість 1',starts:120_000,ends:210_000,people:2,...change})
const course=(change:Partial<Rally>={})=>gathering({kind:'checkpoints',starts:30_000,ends:330_000,place:0,people:5,...change})

test('a drift card invites others, guides members and leaves the rest alone during a run',()=>{
  const r=gathering({by:'Ніка'}),mine=gathering({place:0})
  const offer=card(r,17_000,here())!
  assert.match(offer.title,/1:43$/)
  assert.match(offer.detail,/Ніка.*2/)
  assert.deepEqual([offer.main,offer.side],['join','hide'])
  assert.equal(card(r,17_000,here({view:undefined})),undefined)
  const line=card(r,17_000,here({view:'line'}))!
  assert.deepEqual([line.line,line.detail,line.main,line.side],[true,'','join','hide'])
  assert.equal(card(mine,17_000,here({view:undefined}))!.main,'travel')
  assert.equal(card(mine,17_000,here({away:100}))!.main,undefined)
  assert.equal(card(r,130_000,here({view:undefined})),undefined)
  assert.equal(card(r,130_000,here({view:undefined,drives:true}))!.main,undefined)
  assert.equal(card(gathering({people:8}),17_000,here())!.main,undefined,'no free place')
})

test('a drift run shows the standings without buttons, and a result only to members',()=>{
  const run=gathering({place:0,people:3,rank:2,lead:['Ніка',900]}),driving=here({inside:true,drives:true,slides:true,mine:350})
  const view=card(run,130_000,driving)!
  assert.deepEqual([view.hot,view.main,view.side],[true,undefined,undefined])
  assert.match(view.title,/1:20$/)
  assert.equal(view.detail,'Місце: 2 з 3 · Ваші очки: 350 · Попереду: Ніка (900)')
  assert.equal(card({...run,rank:1,lead:['Гість 1',350]},130_000,driving)!.detail,'Місце: 1 з 3 · Ваші очки: 350','a leader hears about nobody')
  assert.equal(card({...run,people:1,rank:1,lead:['Гість 1',350]},130_000,driving)!.detail,'Ваші очки: 350')
  assert.match(card(run,130_000,{...driving,mine:0})!.detail,/пробіл/)
  const end={people:3,over:210_000,top:[['Ніка',900],['Гість 1',350]] as [string,number][]}
  const lost=card(gathering({...end,place:0,rank:2}),211_000,here({mine:350}))!
  assert.deepEqual([lost.title,lost.hot],['Перемога: Ніка',false])
  const won=card(gathering({...end,place:1,rank:1}),211_000,here({mine:900}))!
  assert.deepEqual([won.title,won.hot],['Ви перемогли!',true])
  assert.equal(won.detail,'1. Ніка (900) · 2. Гість 1 (350) · Ваші очки: 900')
  assert.equal(card(gathering({...end,people:1,place:0,rank:1,top:[['Гість 1',350]]}),211_000,here({mine:350}))!.detail,'Ваші очки: 350')
  assert.equal(card(gathering({...end,place:0,top:[]}),211_000,here())!.title,'Ніхто нічого не набрав')
  assert.equal(card(gathering(end),211_000,here()),undefined)
})

test('checkpoints show the standings and the way to the next one',()=>{
  const r=course({rank:2,lead:['Ніка',7]}),view=card(r,80_000,here({mine:4}))!
  assert.match(view.title,/4:10$/)
  assert.match(view.detail,/^Місце: 2 з 5 · Ваші: 4 · Попереду: Ніка \(7\) · ↑/)
  assert.equal(view.main,undefined,'nobody is carried to a checkpoint')
  assert.equal(view.side,'leave')
  assert.equal(card(r,80_000,here({away:20}))!.side,undefined)
  assert.match(card(course({lead:['Ніка',7]}),80_000,here())!.detail,/^Ваші: 0 · Попереду/,'no place before the first one')
  // Someone blocked in the chat has no name on this page.
  assert.match(card(r,80_000,here({name:()=>'Гравець'}))!.detail,/Попереду: Гравець \(7\)/)
})

test('a rally disappears after its result, or when the relay stays silent',()=>{
  assert.equal(faded(gathering(),212_000),false)
  assert.equal(faded(gathering(),213_000),true)
  assert.equal(faded(gathering({over:200_000}),214_999),false)
  assert.equal(faded(gathering({over:200_000}),215_000),true)
})

const moment=(change:Partial<Moment>={}):Moment=>({near:false,fast:false,busy:false,full:false,...change})
// Looks ten times a second, as the game does, and says how long each view stayed.
function watch(v:Invites,id:number,from:number,ms:number,m:Moment){
  const shown={card:0,line:0}
  for(let t=from;t<from+ms;t+=100){
    const view=v.look(id,t,m)
    if(view)shown[view]+=100
  }
  return shown
}

test('a near invitation is a card, a far one a short line at most every ten minutes',()=>{
  const v=new Invites()
  assert.deepEqual(watch(v,1,0,60_000,moment({near:true})),{card:20_000,line:0})
  v.joined()
  assert.deepEqual(watch(v,2,100_000,60_000,moment()),{card:0,line:8000})
  v.joined()
  assert.deepEqual(watch(v,3,300_000,60_000,moment()),{card:0,line:0})
  assert.deepEqual(watch(v,4,710_000,60_000,moment()),{card:0,line:8000})
})

test('a line waits for a fast driver and time stops while something else has the screen',()=>{
  const v=new Invites()
  assert.deepEqual(watch(v,1,0,10_000,moment({fast:true})),{card:0,line:0})
  assert.equal(watch(v,1,10_000,3000,moment()).line,3000)
  assert.equal(watch(v,1,13_000,9000,moment({busy:true})).line,0)
  assert.equal(watch(v,1,22_000,20_000,moment()).line,5000)
})

test('two ignored or closed invitations bring half an hour of quiet, joining ends it',()=>{
  const told:string[]=[],v=new Invites(step=>told.push(step))
  watch(v,1,0,30_000,moment({near:true}))
  v.look(2,40_000,moment({near:true}))
  v.close(41_000)
  assert.deepEqual(told,['shown','ignored','shown','closed'])
  assert.equal(watch(v,3,60_000,30_000,moment({near:true})).card,0)
  // The map still opens it, and closing that is no refusal.
  v.open()
  assert.equal(v.look(3,95_000,moment({full:true})),'card')
  v.close(96_000)
  assert.equal(v.look(3,97_000,moment({near:true})),undefined)
  assert.equal(watch(v,4,1_850_000,1000,moment({near:true})).card,1000)
})

test('the setting keeps far invitations or all of them away',()=>{
  const v=new Invites()
  v.keep('near')
  assert.equal(v.look(1,0,moment()),undefined)
  assert.equal(v.look(1,100,moment({near:true})),'card')
  v.keep('off')
  assert.equal(v.look(2,200,moment({near:true})),undefined)
  v.open()
  assert.equal(v.look(2,300,moment()),'card')
})

test('a checkpoint disappears at once and returns only if the relay never confirms it',()=>{
  const c=new Course(),[x,z,y]=spots[0]
  const pass=(now:number,running=true)=>c.step({x:x-3,y,z},now,running)+c.step({x:x+3,y,z},now+16,running)
  assert.equal(pass(0,false),0,'nothing counts before the start')
  assert.equal(pass(100),1)
  assert.equal(c.left(0),false)
  assert.equal(c.stands([x,z]),false)
  c.step({x:x+20,y,z},500,true)
  c.step({x:x+20,y,z},2200,true)
  assert.equal(c.left(0),true,'not confirmed')
  assert.equal(pass(3000),1)
  c.take([0])
  c.step({x:x+3,y,z},9000,true)
  assert.equal(c.left(0),false)
  assert.equal(c.points.length,spots.length-1)
  assert.notDeepEqual(c.next(x,z),[x,z])
})
