import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {InputRow} from '../src/modes/list.ts'
import {bot} from '../src/paintball/bots.ts'
import {mirror} from '../src/paintball/mirror.ts'
import {arena,ballOf,base,blocks,cover,Game,hopper,loadTime,meets,muzzle,pitchTo,quiet,rate,side,travel,winning,type Input} from '../src/paintball/rules.ts'
import {paintball} from '../src/paintball/server.ts'
import {happened,ownOf,readHappened,readInput,tickOf,type Tick} from '../src/paintball/wire.ts'
import {heldRows} from '../src/matchday/hold.ts'

const game=(seed=1)=>new Game({seed,bots:bot})
/** Everybody stands still, whoever is not told otherwise. */
const calm=()=>new Game({seed:3,bots:()=>quiet})
const run=(g:Game,seconds:number,inputs:(Input|undefined)[]=[])=>{for(let i=0;i<Math.round(seconds*60);i++)g.advance(inputs)}
/** Two men face each other over open grass, everybody else far aside. */
function duel(d:number){
  const g=calm()
  run(g,3.1)
  g.men.forEach((m,i)=>{Object.assign(m,{u:-12+i%side*.8,v:m.team?21:-21})})
  Object.assign(g.men[0],{u:2.6,v:-d/2,yaw:0});Object.assign(g.men[side],{u:2.6,v:d/2,yaw:Math.PI})
  g.seat(0,true)
  return g
}
const at=(d:number):Input=>({...quiet,fire:true,yaw:0,pitch:pitchTo(d,1.2-muzzle)})

test('bots play whole matches: both sides win some, rounds end, nobody leaves the field or enters a bunker',()=>{
  const wins=[0,0],kinds=new Set<string>()
  for(let seed=1;seed<=12;seed++){
    const g=game(seed)
    let big=0
    for(let n=0;g.phase!=='full';n++){
      assert.ok(n<60*60*12,'a match ends')
      g.advance([])
      if(n%30)continue
      big=Math.max(big,JSON.stringify(tickOf(g,1)).length)
      for(const m of g.men)if(!m.out){
        assert.ok(Math.abs(m.u)<=arena.side&&Math.abs(m.v)<=arena.half)
        assert.ok(!blocks.some(b=>b.round?Math.hypot(m.u-b.u,m.v-b.v)<b.a+.1:Math.abs(m.u-b.u)<b.a+.1&&Math.abs(m.v-b.v)<b.b+.1),'in a bunker')
      }
    }
    assert.ok(Math.max(...g.score)<=winning);assert.ok(big<500,'size '+big)
    for(const h of g.happenings)kinds.add(h.kind)
    wins[g.score[0]>g.score[1]?0:1]++
  }
  assert.ok(wins[0]&&wins[1],String(wins))
  for(const k of ['shot','out','start','round','end'])assert.ok(kinds.has(k),k)
})
test('the same seed gives the same match, and the field is the same for both sides',()=>{
  const [a,b]=[game(7),game(7)]
  run(a,40);run(b,40)
  assert.deepEqual(tickOf(a,1),tickOf(b,1))
  for(const b of blocks)assert.ok(blocks.some(o=>o.u===-b.u&&o.v===-b.v&&o.a===b.a&&o.b===b.b&&o.h===b.h))
})
test('one ball puts a man out, and he walks off and shoots no more',()=>{
  const g=duel(9)
  run(g,.6,[at(9)])
  assert.ok(g.men[side].out);assert.equal(g.men[0].tally.outs,1)
  g.happenings=[];run(g,6)
  assert.ok(Math.abs(g.men[side].u)>arena.side,'beside the field');assert.equal(g.happenings.length,0)
})
test('a bunker stops a ball, and behind a low one it is enough to duck',()=>{
  const low=blocks.find(b=>!b.round&&b.h<1.3&&b.a>b.b)!
  for(const crouch of [true,false]){
    const g=duel(9)
    // Close behind the bunker, with the other ten metres away on the far side.
    Object.assign(g.men[0],{u:low.u,v:low.v+10});Object.assign(g.men[side],{u:low.u,v:low.v-low.b-.5})
    g.men.forEach((m,i)=>{if(i%side)Object.assign(m,{u:12})})
    g.seat(side,true)
    for(let i=0;i<90;i++)g.advance([{...quiet,fire:true,yaw:Math.PI,pitch:pitchTo(10.9,(crouch?1.05:1.45)-muzzle)},undefined,undefined,undefined,{...quiet,crouch}])
    assert.equal(g.men[side].out,!crouch,crouch?'hidden':'seen')
  }
  const b=blocks.find(b=>b.round)!,m=meets(b,b.u,b.v-5,1,0,10,0)!
  assert.ok(Math.abs(m.t*10-(5-b.a))<1e-9);assert.deepEqual([m.nu,Math.round(m.nv*1e6)/1e6],[0,-1])
  assert.equal(meets(b,b.u,b.v-5,b.h+.1,0,10,0),undefined,'over the top')
})
test('a hopper empties at its own pace, a pod fills it, and there are only so many',()=>{
  const g=duel(40)
  g.men[side].u=12
  const fire:Input={...quiet,fire:true,yaw:Math.PI,pitch:.3}
  run(g,1,[fire])
  assert.ok(Math.abs(g.men[0].shots-1/rate)<=1,'shots '+g.men[0].shots)
  run(g,hopper*rate,[fire]);assert.ok(g.men[0].loading>0)
  run(g,loadTime,[quiet]);assert.equal(g.men[0].paint,hopper);assert.equal(g.men[0].pods,1)
  run(g,60,[fire]);assert.equal(g.men[0].paint+g.men[0].pods,0)
})
test('the flag goes with who takes it, falls with them, and wins the round at the other base',()=>{
  const g=duel(9),m=g.men[0]
  Object.assign(m,{u:.3,v:.3});g.advance([quiet])
  assert.equal(g.flag.by,0);assert.ok(m.flag)
  Object.assign(m,{u:0,v:base.v-.05});run(g,.3,[{...quiet,v:1}])
  assert.deepEqual(g.score,[1,0]);assert.equal(m.tally.flags,1);assert.equal(g.phase,'round')
  const h=duel(6)
  Object.assign(h.men[side],{u:.2,v:.2});h.advance([quiet]);assert.equal(h.flag.by,side)
  Object.assign(h.men[side],{u:2.6,v:3})
  run(h,.6,[at(6)])
  assert.ok(h.men[side].out);assert.equal(h.flag.by,-1);assert.ok(h.happenings.some(e=>e.kind==='drop'))
})
test('a page flies the same ball as the relay from the message alone',()=>{
  const g=duel(9);g.men[side].u=12
  g.men[0].yaw=.3;run(g,.02,[{...quiet,fire:true,yaw:.3,pitch:.01}])
  const shot=g.happenings.find(h=>h.kind==='shot')!,sent=readHappened(JSON.parse(JSON.stringify(happened([shot])))[0])
  assert.deepEqual(sent,shot)
  if(sent.kind!=='shot')throw Error()
  const a=ballOf(shot as typeof sent),b=ballOf(sent)
  for(let i=0;i<20;i++){assert.deepEqual(travel(a),travel(b));assert.deepEqual(a,b)}
  assert.equal(cover(0,0,1,0,0,0),undefined)
})
test('over a shaky line my man moves smoothly, and my marker counts as the relay does',()=>{
  const mine=2,g=paintball.create(5),page=mirror(mine),up:{at:number,i:InputRow}[]=[],down:{at:number,raw:string}[]=[],queue:InputRow[]=[]
  let seed=1,now=5000,lastUp=0,lastDown=0,hold:Input=quiet,left=0,answered=0,used=0,worst=0,was:{u:number,v:number}|undefined,drawn=0
  const late=()=>60+(seed=seed*16807%2147483647)/2147483647*40
  paintball.seat(g,mine,true)
  for(const m of g.men)if(m.team)m.out=false
  let steps=0
  for(let n=0;n<60*22&&g.phase!=='round'&&!g.men[mine].out;n++,steps++){
    now+=1000/60
    while(up.length&&up[0].at<=now)queue.push(up.shift()!.i)
    let c=hold
    if(!left&&queue.length){const i=queue.shift()!;c=hold=readInput(i);[answered,left]=i;used=0}
    if(left){left--;used++}
    const inputs:Input[]=[];inputs[mine]=c;g.advance(inputs)
    if(n%3===0)down.push({at:lastDown=Math.max(lastDown,now+late()),raw:JSON.stringify({...tickOf(g,1),h:paintball.news(g),...ownOf(g,mine,answered,used,true)})})
    while(down.length&&down[0].at<=now)page.take(JSON.parse(down.shift()!.raw) as Tick,now)
    if(page.ready)for(const i of page.steer({...quiet,u:Math.cos(n/60)*.6,v:-.2+Math.sin(n/60)*.3,fire:n%200<100,yaw:Math.PI+Math.sin(n/50),pitch:.2},1/60,now))up.push({at:lastUp=Math.max(lastUp,now+late()),i})
    const s=page.sight(now,1/60)
    if(!s)continue
    drawn+=page.happenings().filter(h=>h.kind==='shot'&&h.man===mine).length
    const m=s.men[mine]
    if(was&&s.phase==='play')worst=Math.max(worst,Math.hypot(m.u-was.u,m.v-was.v))
    was={u:m.u,v:m.v}
  }
  assert.ok(steps>60*10,'long enough: '+steps)
  // A step is 0.085 m.
  assert.ok(worst<.35,'hop of '+worst)
  assert.ok(page.meter.fix/page.meter.fixes<.1,'corrections of '+page.meter.fix/page.meter.fixes)
  assert.ok(drawn>10&&Math.abs(drawn-g.men[mine].shots)<=5,'balls '+drawn+' and '+g.men[mine].shots)
})
test('the low walk keeps the feet on the ground and the knees in reach',()=>{
  const bones=19,frames=17,rows=heldRows(bones,frames)
  assert.equal(rows.length,(frames+2)*bones*12);assert.ok(rows.every(Number.isFinite))
  for(let f=0;f<frames;f++)for(const [foot,x] of [[11,.1964],[18,-.1964]]){
    const k=(f*bones+foot)*12+4,y=rows[k]*x+rows[k+1]*.0887+rows[k+2]*.019+rows[k+3]
    assert.ok(y>.08&&y<.2,'ankle at '+y)
  }
})
