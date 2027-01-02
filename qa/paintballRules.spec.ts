import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assist,barrel,eyeOf} from '../src/paintball/aim.ts'
import {bot,wayTo} from '../src/paintball/bots.ts'
import {base,bunkers,clear,field,fieldLocal,fieldPoint,firstBunker,onMat,spawn} from '../src/paintball/field.ts'
import {aimAt,ballOf,fly,goalFlags,gun,Match,most,muzzleHeight,outSteps,quiet,roundSeconds,safeSteps,seats,type Input} from '../src/paintball/rules.ts'

const idle=()=>({...quiet})
/** A match where nobody moves unless told to, already in play. */
function still(people=[0,5]){
  const m=new Match({seed:3,bots:(m,i)=>({...quiet,yaw:m.men[i].yaw,pitch:m.men[i].pitch})})
  for(const i of people)m.seat(i,true)
  while(m.phase!=='play')m.advance([])
  for(const x of m.men)if(x.state!=='bench'){x.state='in';x.left=0}
  m.happenings.length=0
  return m
}
const put=(m:Match,i:number,u:number,v:number)=>Object.assign(m.men[i],{u,v,vu:0,vv:0,state:'in',left:0})
const shootAt=(m:Match,i:number,u:number,v:number,h=1.3):Input=>{const [yaw,pitch]=aimAt(m.men[i],u,v,h);return {...quiet,yaw,pitch,fire:true}}

test('both sides have the same field, and places in the city come back',()=>{
  for(const k of bunkers)assert.ok(bunkers.some(o=>Math.abs(o.u+k.u)+Math.abs(o.v+k.v)<1e-9&&o.h===k.h&&o.a===k.a))
  for(const t of [0,1] as const)for(let p=0;p<most;p++){
    const [u,v]=spawn(t,p)
    assert.ok(Math.abs(u)<field.half&&Math.abs(v)<field.side);assert.ok(!onMat(t,u,v),'no start on the mat that scores')
  }
  const [u,v]=fieldLocal(...fieldPoint(3.5,-7));assert.ok(Math.hypot(u-3.5,v+7)<1e-9)
})
test('a ball stops at a bunker at any speed, and flies over a low one',()=>{
  for(const k of bunkers)for(let a=0;a<6.28;a+=.37){
    const from={u:k.u+Math.cos(a)*3,v:k.v+Math.sin(a)*3}
    assert.ok(!clear({...from,h:.6},{u:k.u-Math.cos(a)*3,v:k.v-Math.sin(a)*3,h:.6}))
    const b=ballOf({man:0,n:1,tick:0,lead:0,...from,h:.9,yaw:a+Math.PI,pitch:0},0)
    let end;for(let i=0;i<20&&!end;i++)end=fly(b,[],()=>true)
    // A neighbour may be nearer. Nothing gets to the other side.
    assert.ok(end&&(end.u-k.u)*Math.cos(a)+(end.v-k.v)*Math.sin(a)>-.1,JSON.stringify(k))
  }
  const low=bunkers.find(k=>k.h<1.5&&k.u===0)!,tall=bunkers.find(k=>k.h>1.5)!
  assert.ok(clear({u:low.u-2,v:low.v,h:1.38},{u:low.u+2,v:low.v,h:1.3}));assert.ok(!clear({u:tall.u-2,v:tall.v,h:1.38},{u:tall.u+2,v:tall.v,h:1.3}))
  assert.equal(firstBunker({u:low.u,v:low.v,h:3,du:0,dv:0,dh:-3},.05)?.top,true)
})
test('the way round the bunkers never goes through one',()=>{
  for(const [a,b] of [[[-20,0],[19.4,0]],[[-11.6,-9.5],[-11.6,-5]],[[-5,1],[5,-1]]] as [number,number][][]){
    let at=a,long=0
    for(let i=0;i<20&&Math.hypot(at[0]-b[0],at[1]-b[1])>.01;i++){
      const to=wayTo(at,b)
      assert.equal(firstBunker({u:at[0],v:at[1],h:.5,du:to[0]-at[0],dv:to[1]-at[1],dh:0},.35),undefined)
      long+=Math.hypot(to[0]-at[0],to[1]-at[1]);at=to
    }
    assert.ok(at===b&&long<Math.hypot(a[0]-b[0],a[1]-b[1])*1.6+1)
  }
})
test('the trigger held down: four balls a second, twelve, then a refill',()=>{
  const m=still(),fire:Input={...quiet,yaw:Math.PI,pitch:.3,fire:true}
  for(let i=0;i<60;i++)m.advance([fire])
  assert.equal(m.shots.length,4)
  for(let i=0;i<125;i++)m.advance([fire])
  assert.equal(m.shots.length,12);assert.ok(m.men[0].refill>0)
  for(let i=0;i<gun.refill;i++)m.advance([fire])
  assert.ok(m.shots.length>=13)
  const n=m.men[0].ammo;m.advance([{...fire,fire:false,refill:true}]);assert.ok(m.men[0].refill>0&&n<gun.load)
})
test('a hit paints, sends to the own start and protects there until the first ball',()=>{
  const m=still()
  put(m,0,-3,1);put(m,5,3,1);m.flag.holder=5
  let t=0
  while(m.men[5].state==='in'&&t++<200)m.advance([shootAt(m,0,3,1),undefined,undefined,undefined,undefined,idle()])
  assert.equal(m.men[5].state,'out');assert.equal(m.men[0].tally.hits,1);assert.equal(m.men[5].tally.painted,1)
  assert.deepEqual(m.happenings.map(h=>h.kind),['hit','drop']);assert.equal(m.flag.holder,-1)
  for(let i=0;i<outSteps;i++)m.advance([])
  const [u,v]=spawn(1,0)
  assert.equal(m.men[5].state,'safe');assert.ok(Math.hypot(m.men[5].u-u,m.men[5].v-v)<.01)
  const away={...quiet,yaw:0,pitch:.9,fire:true}
  m.advance([undefined,undefined,undefined,undefined,undefined,away]);assert.equal(m.men[5].state,'in')
  m.men[5].state='safe';m.men[5].left=safeSteps;put(m,0,m.men[5].u-4,m.men[5].v)
  const hits=m.men[0].tally.hits
  for(let i=0;i<60;i++)m.advance([shootAt(m,0,m.men[5].u,m.men[5].v)])
  assert.equal(m.men[0].tally.hits,hits,'safe')
})
test('nobody paints his own side, or anybody through a bunker',()=>{
  const m=still()
  put(m,0,-3,0);put(m,1,0,0)
  for(let i=0;i<120;i++)m.advance([shootAt(m,0,0,0)])
  assert.equal(m.men[1].state,'in')
  const k=bunkers.find(k=>k.h>1.5)!
  put(m,0,k.u-3,k.v);put(m,5,k.u+1.6,k.v);put(m,1,-20,10)
  for(let i=0;i<180;i++)m.advance([shootAt(m,0,k.u+1.6,k.v)])
  assert.equal(m.men[5].state,'in')
})
test('the flag: taken, dropped, home after six seconds, and a point on the other side’s mat',()=>{
  const m=still()
  put(m,0,-.5,0);m.advance([idle()]);assert.equal(m.flag.holder,0)
  // Carried, but not onto the own mat.
  put(m,0,-base.u,0);m.advance([idle()]);assert.deepEqual(m.score,[0,0])
  m.men[0].person=true;put(m,0,-9,10);m.advance([idle()]);m.seat(0,true)
  m.flag.holder=-1;m.flag.u=-9;m.flag.v=10;m.flag.wait=360;put(m,0,-20,-10)
  for(let i=0;i<361;i++)m.advance([idle()])
  assert.deepEqual([m.flag.u,m.flag.v],[0,0])
  put(m,0,0,.4);m.advance([idle()]);put(m,0,base.u,0);m.advance([idle()])
  assert.deepEqual(m.score,[1,0]);assert.equal(m.phase,'flag');assert.equal(m.men[0].tally.flags,1)
})
test('a picture from a moment ago counts, a longer one only a little',()=>{
  const shot=(lag:number,far:number)=>{
    const m=still();put(m,0,-3.2,1);put(m,5,far,1)
    for(let i=0;i<20;i++)m.advance([{...shootAt(m,0,far,1),fire:false},undefined,undefined,undefined,undefined,idle()])
    // He has just stepped aside; the shooter still sees him there.
    m.men[0].lag=lag;const aim=shootAt(m,0,far,1)
    put(m,5,far,4)
    for(let i=0;i<30;i++)m.advance([{...aim,fire:!i},undefined,undefined,undefined,undefined,idle()])
    return {state:m.men[5].state,lead:m.shots[0].lead}
  }
  assert.equal(shot(0,-.4).state,'in');assert.equal(shot(8,-.4).state,'out')
  // Nine steps of flight are four metres. Farther than that a dodge is a dodge.
  assert.equal(shot(99,2.4).lead,9);assert.equal(shot(99,2.4).state,'in')
})
test('sides grow with people and shrink only between rounds',()=>{
  const m=still([0])
  assert.equal(m.size,3)
  for(const i of [1,2,5])m.seat(i,true)
  assert.equal(m.size,4);m.seat(3,true);assert.equal(m.size,5);assert.equal(m.men.filter(x=>x.state==='bench').length,0)
  for(const i of [1,2,3,5])m.seat(i,false)
  assert.equal(m.size,5)
  m.round=roundSeconds*60;while(m.phase!=='ready')m.advance([idle()])
  assert.equal(m.size,3);assert.equal(m.men.filter(x=>x.state==='bench').length,4)
})
test('the help turns a little, never through a bunker, and the barrel goes where the eye looks',()=>{
  const me={u:-9,v:-1},man={u:1,v:-.9,vu:0,vv:0,team:1 as const,state:'in' as const}
  const [yaw,pitch]=aimAt(me,man.u,man.v,1.3),off={yaw:yaw+.05,pitch}
  assert.equal(assist(me,0,off,[man],0).yaw,off.yaw,'none for a mouse')
  const a=assist(me,0,off,[man],1);assert.ok(Math.abs(a.yaw-yaw)<.004&&a.ready)
  const far={yaw:yaw+.2,pitch};assert.equal(assist(me,0,far,[man],1).target,-1)
  const tall=bunkers.find(k=>k.h>1.5)!;assert.equal(assist({u:tall.u-3,v:tall.v},0,{yaw:0,pitch:0},[{...man,u:tall.u+3,v:tall.v}],1).target,-1)
  // What is in the middle of the picture is what the ball meets, mouse or thumb.
  for(const o of [{u:1,v:-1},{u:-3,v:1.5},{u:8,v:-3}]){
    if(!clear({...me,h:1.5},{...o,h:1.3}))continue
    let view={yaw:Math.atan2(o.v-me.v,o.u-me.u),pitch:0}
    for(let i=0;i<5;i++){const e=eyeOf(me,view);view={yaw:Math.atan2(o.v-e.v,o.u-e.u),pitch:Math.atan2(1.2-e.h,Math.hypot(o.u-e.u,o.v-e.v))}}
    const b=barrel(me,view,[o]),[u,v]=[me.u+.42*Math.cos(view.yaw)-.14*Math.sin(view.yaw),me.v+.42*Math.sin(view.yaw)+.14*Math.cos(view.yaw)]
    const ball=ballOf({man:0,n:1,tick:0,lead:0,u,v,h:muzzleHeight,yaw:b.yaw,pitch:b.pitch},0)
    let end;for(let i=0;i<72&&!end;i++)end=fly(ball,[o],()=>true)
    assert.equal(end?.what,'man',JSON.stringify({o,end}))
  }
})
test('bots: the same seed gives the same match, fair sides, nobody stuck, flags decide',()=>{
  const run=(seed:number)=>{
    const m=new Match({seed,bots:bot}),stay=new Int32Array(seats),was=m.men.map(x=>[x.u,x.v])
    let worst=0,flags=0,rounds=0
    while(m.phase!=='full'){
      m.advance([])
      for(const h of m.happenings.splice(0)){if(h.kind==='score')flags++;if(h.kind==='score'||h.kind==='time')rounds++}
      m.shots.length=0
      if(m.phase==='play')m.men.forEach((x,i)=>{
        if(x.state==='bench')return
        if(Math.hypot(x.u-was[i][0],x.v-was[i][1])>.25){was[i]=[x.u,x.v];stay[i]=0}else worst=Math.max(worst,++stay[i])
      })
    }
    return {m,worst,flags,rounds}
  }
  const a=run(5),b=run(5)
  assert.deepEqual(a.m.men.map(x=>x.tally),b.m.men.map(x=>x.tally));assert.deepEqual(a.m.score,b.m.score)
  let wins=0,flags=0,rounds=0,hits=0
  const n=50
  for(let i=0;i<n;i++){
    const r=run(i*77+1)
    wins+=Number(r.m.winner===0);flags+=r.flags;rounds+=r.rounds;hits+=r.m.men.reduce((n,x)=>n+x.tally.hits,0)
    assert.ok(r.worst<12*60,`somebody stood for ${(r.worst/60).toFixed(0)} s in match ${i}`)
    assert.ok(Math.max(...r.m.score)<=goalFlags)
  }
  assert.ok(wins>=n*.34&&wins<=n*.66,wins+' of '+n+' for the first side')
  assert.ok(flags/rounds>.6,'rounds that end with a flag: '+(flags/rounds).toFixed(2))
  assert.ok(hits/n>40&&hits/n<130,'hits in a match: '+hits/n)
})
