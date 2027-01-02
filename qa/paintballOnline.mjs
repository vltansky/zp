// Paintball with other people in two real browsers: both sign up, one paints the other,
// runs with the flag, loses the connection and comes back, and both see one result.
//   node qa/paintballOnline.mjs [url] [folder for pictures]
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launch,openGame} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

const dir=process.argv[3]??'dist/paintball'
mkdirSync(dir,{recursive:true})
const servers=await cityServers(process.argv[2]),browser=await launch(),all=[]
const open=async more=>{
  const game=await openGame(browser,{base:servers.dev.url,query:'qa&multiplayer=local&traffic=off&paintball&lang=uk',init:relayInit(servers.relay.port),viewport:{width:640,height:360},...more})
  all.push(game)
  return game.page
}
const state=page=>page.evaluate(()=>{
  const l=sim.ui.paintball,t=l?.mirror?.last
  return {status:l?.status,playing:l?.playing,tick:t&&{t:t.t,p:t.p,s:t.s,c:t.c,y:t.y},meter:l?.mirror?.meter,told:window.told,hits:window.hits,card:document.querySelector('#paintCard:not([hidden])')?.innerText,hud:document.querySelector('#gameHud')?.innerText,ended:l?.ended}
})
// Waits on this side, so that a failure says what the page looked like.
async function until(page,test,what,ms=40000){
  for(const end=Date.now()+ms;Date.now()<end;await new Promise(r=>setTimeout(r,250)))if(await page.evaluate(test))return
  throw Error('Timed out: '+what+' '+JSON.stringify(await state(page)))
}
const say=(name,value)=>console.log(name,JSON.stringify(value))
/** Hands for a page: they walk, turn and press as a person does, and look for the other person first. */
async function hands(page){
  await page.evaluate(async()=>{
    const at=name=>import(new URL('src/paintball/'+name,location.href.split('?')[0]).href),[F,A,B,R]=await Promise.all(['field.ts','aim.ts','bots.ts','rules.ts'].map(at))
    const down=new Set(),key=(code,on)=>{
      if(on===down.has(code))return
      if(on)down.add(code);else down.delete(code)
      document.body.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,key:code,bubbles:true}))
    }
    window.hits=[];window.letGo=()=>{clearInterval(window.handsOn);for(const k of [...down])key(k,false)}
    window.handsOn=setInterval(()=>{
      const run=sim.games.desk?.play?.play.probe?.(),s=run?.sight
      if(!s||document.querySelector('dialog[open]'))return window.hits.length>1e6||[...down].forEach(k=>key(k,false))
      const me=s.men[run.mine],view=run.controls.view,people=run.lobby.status.people.map(p=>p[0])
      for(const h of run.lobby.mirror.last.h??[])if(h[0]===0&&(h[1]===run.mine||h[3]===run.mine)&&!hits.some(x=>x.join()===h.join()))hits.push(h)
      const foes=s.men.map((o,i)=>({...o,i,d:Math.hypot(o.u-me.u,o.v-me.v)})).filter(o=>o.team!==me.team&&o.state==='in'&&F.clear({u:me.u,v:me.v,h:1.4},{u:o.u,v:o.v,h:1.5})).sort((a,b)=>a.d-b.d+(people.includes(a.i)?-9:0)-(people.includes(b.i)?-9:0))
      const foe=foes.find(o=>o.d<20),have=s.flag.holder===run.mine
      const goal=have?[F.toward(me.team)*19.6,0]:[s.flag.u,s.flag.v],to=B.wayTo([me.u,me.v],goal)
      let want={yaw:Math.atan2(to[1]-me.v,to[0]-me.u),pitch:0}
      if(foe&&!have)for(let i=0;i<5;i++){const e=A.eyeOf(me,want);want={yaw:Math.atan2(foe.v-e.v,foe.u-e.u),pitch:Math.atan2(1.2-e.h,Math.hypot(foe.u-e.u,foe.v-e.v))}}
      const off=R.turnTo(view.yaw,want.yaw)
      view.yaw+=Math.max(-.5,Math.min(.5,off));view.pitch=want.pitch
      key('Space',!!foe&&!have&&Math.abs(off)<.3);key('KeyW',!foe||have||foe.d>9);key(Math.floor(performance.now()/1500)%2?'KeyA':'KeyD',!!foe&&!have);key(Math.floor(performance.now()/1500)%2?'KeyD':'KeyA',false)
    },60)
  })
}
const tell=page=>page.evaluate(()=>{const l=sim.ui.paintball,t=l.tell.bind(l);window.told=[];l.tell=(...a)=>{told.push(a);t(...a)}})
try{
  const a=await open(),b=await open()
  for(const p of [a,b]){await until(p,()=>sim.ui.paintball?.status&&!document.getElementById('loading'),'the city and the relay',120000);await tell(p)}
  assert.equal(await a.evaluate(()=>!!sim.ui.paintball.offer),true)
  await a.evaluate(()=>sim.ui.paintball.offer.use())
  await until(b,()=>document.querySelector('#paintCard:not([hidden])'),'the invitation',15000)
  await b.screenshot({path:dir+'/card.png'});say('card',(await state(b)).card)
  await b.keyboard.press('Digit9')
  await until(a,()=>sim.ui.paintball.status.waiting===2||sim.ui.paintball.status.phase==='playing','both signed up',8000)
  for(const p of [a,b])await until(p,()=>sim.ui.paintball.playing&&sim.ui.paintball.mirror?.ready,'the match',60000)
  await Promise.all([hands(a),hands(b)])
  await until(a,()=>window.hits.length>0,'a hit',90000)
  await Promise.all([a.screenshot({path:dir+'/a.png'}),b.screenshot({path:dir+'/b.png'})])
  const [x,y]=await Promise.all([state(a),state(b)]);say('a',x);say('b',y)
  assert.deepEqual(x.status.people,y.status.people);assert.equal(x.status.people.length,2);assert.ok(x.meter.answers>5)
  // A lost connection: the same place again.
  const seat=x.status.seat
  await b.evaluate(()=>citySocket.close())
  await until(b,()=>citySocket.readyState===1&&sim.ui.paintball.status?.seat!==undefined&&sim.ui.paintball.mirror?.meter.answers>20,'the place after a lost connection',40000)
  say('back',await state(b));assert.notEqual((await state(b)).status.seat,seat)
  // To the last whistle. Each page sees the end.
  for(let i=0;i<70&&!await a.evaluate(()=>document.querySelector('#gameDesk')?.open);i++){
    await a.waitForTimeout(4000)
    if(i%4===0)say('score',await a.evaluate(()=>({s:sim.ui.paintball.mirror?.last?.s,c:sim.ui.paintball.mirror?.last?.c,hits:window.hits.length,f:sim.ui.paintball.mirror?.last?.f})))
    if(i===3)await a.screenshot({path:dir+'/later.png'})
  }
  await a.waitForTimeout(1500)
  const result=await a.evaluate(()=>document.querySelector('#gameDesk').innerText);say('result',result);assert.match(result,/\d–\d/)
  await a.screenshot({path:dir+'/result.png'})
  const [p,q]=await Promise.all([state(a),state(b)]);assert.deepEqual(p.ended?.score,q.ended?.score);assert.ok(p.ended)
  const hits=await Promise.all([a,b].map(g=>g.evaluate(()=>window.hits)));say('hits seen',hits)
  const both=hits[0].filter(h=>h[1]===p.status.seat&&h[3]===q.status.seat||h[3]===p.status.seat&&h[1]===q.status.seat);say('one painted the other',both)
  // One more match, and one leaves it.
  await a.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].find(b=>/Ще раз/.test(b.innerText)).click())
  await until(a,()=>sim.ui.paintball.joined&&!sim.ui.paintball.playing,'the next sign-up',20000)
  await b.evaluate(()=>{letGo();[...document.querySelectorAll('#gameDesk footer button')].find(b=>/Піти/.test(b.innerText)).click()})
  await until(a,()=>sim.ui.paintball.playing&&sim.ui.paintball.mirror?.ready,'the next match',90000)
  await a.evaluate(()=>letGo())
  await a.evaluate(()=>sim.games.open());await a.waitForSelector('#gameDesk[open]');await a.screenshot({path:dir+'/pause.png'})
  await a.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].at(-1).click())
  await until(b,()=>sim.ui.paintball.status.phase!=='playing','the match without people ends',10000)
  const told=await a.evaluate(()=>told);say('told',told)
  for(const step of ['finish'])assert.equal(told.filter(t=>t[0]===step).length,1,step+' is counted once')
  say('errors',all.map(g=>g.errors));assert.ok(all.every(g=>!g.errors.length))
  console.log('ok')
}finally{await browser.close();await servers.stop()}
