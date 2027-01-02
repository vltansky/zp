// Five-a-side with other people in a real browser: one signs up and plays, another
// watches from the touchline, cheers, comes on for a bot, and both see one score.
//   node qa/footballOnline.mjs [url] [folder for pictures]
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launch,openGame} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

const dir=process.argv[3]??'dist/football'
mkdirSync(dir,{recursive:true})
const servers=await cityServers(process.argv[2]),browser=await launch(),all=[]
const open=async more=>{
  const game=await openGame(browser,{base:servers.dev.url,query:'qa&football&multiplayer=local&traffic=off',init:relayInit(servers.relay.port),viewport:{width:640,height:400},...more})
  all.push(game)
  await game.page.evaluate(()=>{const {player}=sim;Object.assign(player,{drive:false,x:-981-34,z:-1068+2,yaw:Math.PI/2,view:0,pitch:-.05});player.y=player.world.ground(player.x,player.z,undefined,true);sim.ui.mode()})
  return game.page
}
const state=page=>page.evaluate(()=>{
  const l=sim.ui.football,t=l?.mirror?.last
  return {status:l?.status,playing:l?.playing,tick:t&&{t:t.t,p:t.p,s:t.s,c:t.c},meter:l?.mirror?.meter,card:document.querySelector('#fiveCard:not([hidden])')?.innerText,action:sim.pastimes.look(sim.player)?.label,
    hud:document.querySelector('#gameHud')?.innerText,scene:!!sim.scene?.getObjectByName?.('Five-a-side'),drawn:window.matchday?.counts?.().playerTriangles,p:[sim.player.x,sim.player.z]}
})
// Waits on this side, so that a failure says what the page looked like.
async function until(page,test,what,ms=40000){
  for(const end=Date.now()+ms;Date.now()<end;await new Promise(r=>setTimeout(r,250)))if(await page.evaluate(test))return
  throw Error('Timed out: '+what+' '+JSON.stringify({...await state(page),stage:await page.evaluate(()=>window.matchday?.stage+' '+window.citySocket?.url+' '+window.citySocket?.readyState)}))
}
const say=(name,value)=>console.log(name,JSON.stringify(value))
try{
  const a=await open(),b=await open({viewport:{width:390,height:700},isMobile:true,hasTouch:true})
  for(const p of [a,b])await until(p,()=>window.matchday?.stage==='ready'&&sim.ui.football?.status,'the stadium and the relay',60000)
  say('before',await state(a))
  await a.evaluate(()=>sim.pastimes.look(sim.player).use(.3,performance.now()))
  await until(b,()=>sim.ui.football.status.phase==='gathering'&&document.querySelector('#fiveCard:not([hidden])'),'the invitation',10000)
  say('sign-up, player',await state(a));say('sign-up, other',await state(b))
  await b.screenshot({path:dir+'/card.png'})
  // Nobody has to wait a minute here.
  await until(a,()=>sim.ui.football.playing&&sim.ui.football.mirror?.last?.p===1,'the match',90000)
  await a.keyboard.down('KeyW');await a.keyboard.down('ShiftLeft')
  await a.waitForTimeout(4000)
  await a.screenshot({path:dir+'/player.png'})
  await a.keyboard.press('KeyE')
  await a.keyboard.up('KeyW');await a.keyboard.up('ShiftLeft')
  const playing=await state(a);say('playing',playing)
  assert.ok(playing.meter.answers>5,'the relay answers the stick')
  const watching=await state(b);say('watching',watching)
  assert.equal(watching.playing,false);assert.ok(watching.tick,'a spectator gets the match')
  assert.equal(watching.action,'Вийти на поле')
  await b.screenshot({path:dir+'/watch.png'})
  await b.evaluate(()=>{sim.pastimes.look(sim.player).use(.3,performance.now())})
  await until(b,()=>sim.ui.football.playing&&sim.ui.football.mirror?.ready,'the free place',30000)
  await b.waitForTimeout(3000)
  await b.screenshot({path:dir+'/joined.png'});await a.screenshot({path:dir+'/two.png'})
  const [x,y]=await Promise.all([state(a),state(b)])
  say('two, first',x);say('two, second',y)
  assert.deepEqual(x.status.people,y.status.people);assert.equal(x.status.people.length,2);assert.deepEqual(x.tick.s,y.tick.s)
  // Leaving gives the place back to a bot.
  await b.evaluate(()=>sim.games.open());await b.waitForSelector('#gameDesk[open]');await b.screenshot({path:dir+'/pause.png'})
  await b.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].at(-1).click())
  await until(a,()=>sim.ui.football.status.people.length===1,'the place given back',8000)
  say('left',await state(b))
  say('errors',all.map(g=>g.errors));assert.ok(all.every(g=>!g.errors.length))
  console.log('ok')
}finally{await browser.close();await servers.stop()}
