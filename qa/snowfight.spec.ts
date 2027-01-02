import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {InputRow} from '../src/modes/list.ts'
import {bot} from '../src/snowfight/bots.ts'
import {mirror} from '../src/snowfight/mirror.ts'
import {arena,blocks,covered,Fight,frozen,frozenAt,quiet,reload,side,thawTime,winning,type Input} from '../src/snowfight/rules.ts'
import {snowfight} from '../src/snowfight/server.ts'
import {ownOf,readInput,tickOf,type Tick} from '../src/snowfight/wire.ts'

const fight=(seed=1)=>new Fight({seed,bots:bot})
/** Everybody stands still, whoever is not told otherwise. */
const calm=()=>new Fight({seed:3,bots:()=>quiet})
const run=(f:Fight,seconds:number,inputs:(Input|undefined)[]=[])=>{for(let i=0;i<seconds*60;i++)f.advance(inputs)}
const put=(f:Fight,i:number,u:number,v:number,fu=0,fv=1)=>{Object.assign(f.men[i],{u,v,vu:0,vv:0,fu,fv})}
/** Nobody but these two in reach of each other. */
function duel(d:number){
  const f=calm()
  run(f,3.1)
  put(f,0,-2,-d/2);put(f,side,-2,d/2,0,-1)
  for(const i of [1,2,3])put(f,i,-11+i,-18)
  for(const i of [5,6,7])put(f,i,11-i+4,18)
  f.seat(0,true)
  return f
}

test('bots play whole matches: both sides win some, rounds end in time, nobody leaves the arena or enters a wall',()=>{
  const wins=[0,0],kinds=new Set<string>()
  for(let seed=1;seed<=12;seed++){
    const f=fight(seed)
    let big=0
    for(let n=0;f.phase!=='full';n++){
      assert.ok(n<60*60*15,'a match ends')
      f.advance([])
      if(n%30)continue
      big=Math.max(big,JSON.stringify(tickOf(f,1)).length)
      for(const m of f.men){
        assert.ok(Math.abs(m.u)<=arena.side&&Math.abs(m.v)<=arena.half)
        assert.ok(!blocks.some(b=>Math.abs(m.u-b.u)<b.a+.1&&Math.abs(m.v-b.v)<b.b+.1),'in a wall')
      }
    }
    assert.ok(Math.max(...f.score)<=winning);assert.ok(f.time>60&&f.time<900,String(f.time));assert.ok(big<700,'size '+big)
    for(const h of f.happenings)kinds.add(h.kind)
    wins[f.score[0]>f.score[1]?0:1]++
  }
  assert.ok(wins[0]&&wins[1],String(wins))
  for(const k of ['throw','hit','freeze','thaw','wall','round','end'])assert.ok(kinds.has(k),k)
})
test('the same seed gives the same match',()=>{
  const [a,b]=[fight(7),fight(7)]
  run(a,40);run(b,40)
  assert.deepEqual(tickOf(a,1),tickOf(b,1))
})
test('three throws freeze the man in front, and a wall stops them',()=>{
  const f=duel(7)
  for(let i=0;i<frozenAt;i++){f.advance([{...quiet,throw:true}]);run(f,reload+.1,[quiet])}
  run(f,.5,[quiet])
  assert.ok(frozen(f.men[side]));assert.deepEqual(f.men[0].tally,{hits:3,froze:1,thawed:0})
  const g=duel(7)
  // Each beside an opposite edge of the wall in the middle.
  put(g,0,0,-2.1);put(g,side,0,2.1,0,-1)
  assert.ok(covered(0,-2.1,0,2.1,1.2))
  for(let i=0;i<4;i++){g.advance([{...quiet,throw:true}]);run(g,reload+.1,[quiet])}
  assert.equal(g.men[side].hits,0);assert.ok(g.happenings.some(h=>h.kind==='wall'))
})
test('the hand needs a moment, and a frozen man neither runs nor throws',()=>{
  const f=duel(20)
  for(let i=0;i<60;i++)f.advance([{...quiet,throw:true}])
  assert.ok(f.happenings.filter(h=>h.kind==='throw').length<=Math.ceil(1/reload))
  f.happenings=[];f.men[0].hits=frozenAt
  run(f,1,[{u:1,v:0,throw:true}])
  assert.ok(Math.abs(f.men[0].u+2)<.4);assert.equal(f.happenings.filter(h=>h.kind==='throw').length,0)
})
test('a team mate beside a frozen man thaws him, one hit from ice again',()=>{
  const f=duel(20)
  f.men[1].hits=frozenAt
  put(f,0,f.men[1].u+1,f.men[1].v)
  run(f,thawTime-.3,[quiet]);assert.ok(frozen(f.men[1]))
  run(f,.5,[quiet])
  assert.equal(f.men[1].hits,frozenAt-1);assert.equal(f.men[0].tally.thawed,1)
})
test('a round goes to the side that froze everybody, and out of time to the side with fewer hits',()=>{
  const f=duel(20)
  for(const i of [4,5,6,7])f.men[i].hits=frozenAt
  f.advance([quiet])
  assert.deepEqual(f.score,[1,0]);assert.equal(f.phase,'round')
  run(f,8);assert.equal(f.phase,'play');assert.equal(f.round,2);assert.ok(f.men.every(m=>!m.hits))
  f.men[1].hits=1;run(f,76)
  assert.deepEqual(f.score,[1,1])
})
test('over a shaky line my man moves smoothly and stays where the relay has him',()=>{
  const mine=2,f=snowfight.create(5),page=mirror(mine),up:{at:number,i:InputRow}[]=[],down:{at:number,raw:string}[]=[],queue:InputRow[]=[]
  let seed=1,now=5000,lastUp=0,lastDown=0,hold=quiet,left=0,answered=0,used=0,worst=0,was:{u:number,v:number}|undefined,thrown=0
  const late=()=>60+(seed=seed*16807%2147483647)/2147483647*40
  f.seat(mine,true)
  for(let n=0;n<60*30;n++){
    now+=1000/60
    while(up.length&&up[0].at<=now)queue.push(up.shift()!.i)
    let c=hold
    if(!left&&queue.length){const i=queue.shift()!;c=hold=readInput(i);[answered,left]=i;used=0}else c=snowfight.held(hold)
    if(left){left--;used++}
    const inputs:Input[]=[];inputs[mine]=c;f.advance(inputs)
    if(n%3===0)down.push({at:lastDown=Math.max(lastDown,now+late()),raw:JSON.stringify({...tickOf(f,1),h:snowfight.news(f),...ownOf(f,mine,answered,used,true)})})
    while(down.length&&down[0].at<=now)page.take(JSON.parse(down.shift()!.raw) as Tick,now)
    if(page.ready)for(const i of page.steer({u:Math.cos(n/60),v:Math.sin(n/60),throw:n%50===0},1/60,now))up.push({at:lastUp=Math.max(lastUp,now+late()),i})
    const s=page.sight(now,1/60)
    if(!s)continue
    thrown+=page.happenings().filter(h=>h.kind==='throw'&&h.by===undefined&&h.man===mine).length
    const m=s.men[mine]
    if(was&&s.phase==='play')worst=Math.max(worst,Math.hypot(m.u-was.u,m.v-was.v))
    was={u:m.u,v:m.v}
  }
  // A step is 0.08 m.
  assert.ok(worst<.35,'hop of '+worst)
  assert.ok(page.meter.fix/page.meter.fixes<.1,'corrections of '+page.meter.fix/page.meter.fixes)
  assert.ok(thrown>3,'throws '+thrown)
})
