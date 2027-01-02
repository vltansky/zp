// Five-a-side with other people in a real browser: one signs up and plays, another
// watches from the touchline, cheers, comes on for a bot, and both see one score.
// With `end` instead: one browser comes late to another player's match, loses the
// connection for a moment, plays to the whistle, votes and asks for the next one.
//   node qa/footballOnline.mjs [url] [folder for pictures] [end]
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launch,openGame} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'
import {revision} from '../src/cityWire.ts'

const dir=process.argv[3]??'dist/football'
mkdirSync(dir,{recursive:true})
const servers=await cityServers(process.argv[2]),browser=await launch(),all=[]
const open=async more=>{
  const game=await openGame(browser,{base:servers.dev.url,query:'qa&multiplayer=local&traffic=off',init:relayInit(servers.relay.port),viewport:{width:Number(process.env.WIDE)||640,height:Number(process.env.WIDE)*9/16||400},...more})
  all.push(game)
  await game.page.evaluate(()=>{const {player}=sim;Object.assign(player,{drive:false,x:-981-34,z:-1068+2,yaw:Math.PI/2,view:0,pitch:-.05});player.y=player.world.ground(player.x,player.z,undefined,true);sim.ui.mode()})
  return game.page
}
const state=page=>page.evaluate(()=>{
  const l=sim.ui.modes?.of('football'),t=l?.mirror?.last
  return {status:l?.status,playing:l?.playing,tick:t&&{t:t.t,p:t.p,s:t.s,c:t.c},meter:l?.mirror?.meter,card:document.querySelector('.modeCard:not([hidden])')?.innerText,action:sim.pastimes.look(sim.player)?.label,
    hud:document.querySelector('#gameHud')?.innerText,scene:!!sim.scene?.getObjectByName?.('Five-a-side'),drawn:window.matchday?.counts?.().playerTriangles,p:[sim.player.x,sim.player.z]}
})
// Waits on this side, so that a failure says what the page looked like.
async function until(page,test,what,ms=40000){
  for(const end=Date.now()+ms;Date.now()<end;await new Promise(r=>setTimeout(r,250)))if(await page.evaluate(test))return
  throw Error('Timed out: '+what+' '+JSON.stringify({...await state(page),stage:await page.evaluate(()=>window.matchday?.stage+' '+window.citySocket?.url+' '+window.citySocket?.readyState)}))
}
const say=(name,value)=>console.log(name,JSON.stringify(value))
// A player without a browser, who calls the match and keeps pressing the stick.
async function other(){
  const ws=new WebSocket(servers.relay.url+'/?football=1&v='+revision,{headers:{Origin:new URL(servers.dev.url).origin}})
  let seq=0
  ws.onmessage=e=>{if(String(e.data).startsWith('{"type":"welcome"'))ws.send(JSON.stringify({type:'football-request',act:'join'}))}
  const timer=setInterval(()=>{if(ws.readyState===1){ws.send('ping');ws.send(JSON.stringify({type:'football-input',i:[++seq,3,seq%2?50:-50,0,0,0]}))}},5000)
  return ()=>{clearInterval(timer);ws.close()}
}
async function end(){
  const a=await open()
  await until(a,()=>window.matchday?.stage==='ready'&&sim.ui.modes?.of('football')?.status,'the stadium and the relay',90000)
  const hangUp=await other()
  await until(a,()=>sim.ui.modes?.of('football').status.phase==='playing'&&sim.ui.modes?.of('football').mirror?.ready,'the match of the other',80000)
  const spot=()=>a.evaluate(()=>[sim.player.x,sim.player.z])
  await a.evaluate(()=>{Object.assign(sim.player,{x:-981,z:-1068})})
  await a.waitForTimeout(3000)
  const [x,z]=await spot();say('put off the pitch',[x+981,z+1068]);assert.ok(Math.hypot(x+981,z+1068)>14)
  await a.evaluate(()=>{const l=sim.ui.modes?.of('football'),tell=l.tell.bind(l);window.told=[];l.tell=(...a)=>{told.push(a);tell(...a)};l.ask('join')})
  await until(a,()=>sim.ui.modes?.of('football').playing&&sim.ui.modes?.of('football').mirror?.ready,'a free place',30000)
  await a.evaluate(()=>citySocket.close())
  await until(a,()=>citySocket.readyState===1&&sim.ui.modes?.of('football').playing&&sim.ui.modes?.of('football').status?.seat!==undefined&&sim.ui.modes?.of('football').mirror?.ready,'the same place after a lost connection',40000)
  say('back',await state(a))
  for(let i=0;i<80&&!await a.evaluate(()=>document.querySelector('#gameDesk').open);i++){await a.keyboard.down(i%2?'KeyA':'KeyD');await a.waitForTimeout(4000);await a.keyboard.up(i%2?'KeyA':'KeyD')}
  await a.waitForTimeout(1000)
  say('result',await a.evaluate(()=>document.querySelector('#gameDesk').innerText));await a.screenshot({path:dir+'/result.png'})
  await a.evaluate(()=>document.querySelector('#gameDesk .vote button').click())
  assert.match(await a.evaluate(()=>document.querySelector('#gameDesk').innerText),/\d–\d/)
  say('buttons',await a.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].map(b=>b.innerText)))
  await a.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].find(b=>/Ще раз/.test(b.innerText)).click())
  await until(a,()=>sim.ui.modes?.of('football').status.phase==='gathering'&&sim.ui.modes?.of('football').joined,'the next sign-up',30000)
  const told=await a.evaluate(()=>told);say('told',told)
  for(const step of ['start','finish','vote'])assert.equal(told.filter(t=>t[0]===step).length,1,step+' is counted once')
  hangUp()
}
async function two(){
  const a=await open(),b=await open({viewport:{width:390,height:700},isMobile:true,hasTouch:true})
  for(const p of [a,b])await until(p,()=>window.matchday?.stage==='ready'&&sim.ui.modes?.of('football')?.status,'the stadium and the relay',60000)
  say('before',await state(a))
  await a.evaluate(()=>sim.pastimes.look(sim.player).use(.3,performance.now()))
  await until(b,()=>sim.ui.modes?.of('football').status.phase==='gathering'&&document.querySelector('.modeCard:not([hidden])'),'the invitation',10000)
  say('sign-up, player',await state(a));say('sign-up, other',await state(b))
  await b.screenshot({path:dir+'/card.png'})
  // Nobody has to wait a minute here.
  await until(a,()=>sim.ui.modes?.of('football').playing&&sim.ui.modes?.of('football').mirror?.last?.p===1,'the match',90000)
  await a.keyboard.down('KeyW');await a.keyboard.down('ShiftLeft')
  await until(a,()=>sim.ui.modes.of('football').mirror.stamina<.9&&sim.ui.modes.of('football').mirror.meter.answers>5,'the keys to move the player',40000)
  await a.screenshot({path:dir+'/player.png'})
  await a.keyboard.press('KeyE')
  await a.keyboard.up('ShiftLeft')
  // W stays down: 45 seconds without a key give the place away.
  const playing=await state(a);say('playing',playing)
  assert.ok(playing.meter.answers>5,'the relay answers the stick')
  const watching=await state(b);say('watching',watching)
  assert.equal(watching.playing,false);assert.ok(watching.tick,'a spectator gets the match')
  assert.equal(watching.action,'Вийти на поле')
  await b.screenshot({path:dir+'/watch.png'})
  await b.evaluate(()=>{sim.pastimes.look(sim.player).use(.3,performance.now())})
  await until(b,()=>sim.ui.modes.of('football').playing&&sim.ui.modes.of('football').mirror?.ready,'the free place',30000)
  await b.keyboard.down('KeyD')
  await b.waitForTimeout(3000)
  await b.screenshot({path:dir+'/joined.png'});await a.screenshot({path:dir+'/two.png'})
  const [x,y]=await Promise.all([state(a),state(b)])
  say('two, first',x);say('two, second',y)
  assert.deepEqual(x.status.people,y.status.people);assert.equal(x.status.people.length,2);assert.deepEqual(x.tick.s,y.tick.s)
  await a.keyboard.up('KeyW')
  // Leaving gives the place back to a bot.
  await b.evaluate(()=>sim.games.open());await b.waitForSelector('#gameDesk[open]');await b.screenshot({path:dir+'/pause.png'})
  await b.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].at(-1).click())
  await until(a,()=>sim.ui.modes?.of('football').status.people.length===1,'the place given back',8000)
  say('left',await state(b))
}
try{
  await (process.argv[4]==='end'?end:two)()
  say('errors',all.map(g=>g.errors));assert.ok(all.every(g=>!g.errors.length))
  console.log('ok')
}finally{await browser.close();await servers.stop()}
