// Paintball with the relay in a real browser: one signs up and plays with bots,
// another watches on a phone and then joins, and both see one score.
//   node qa/paintballOnline.mjs [url] [folder for pictures]
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {launch,openGame} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

const dir=process.argv[3]??'dist/paintball'
mkdirSync(dir,{recursive:true})
const servers=await cityServers(process.argv[2]),browser=await launch(),all=[]
const open=async more=>{
  const game=await openGame(browser,{base:servers.dev.url,query:'qa&paintball&season=summer&multiplayer=local&traffic=off',init:relayInit(servers.relay.port),viewport:{width:960,height:540},...more})
  all.push(game)
  await game.page.evaluate(()=>{const {player}=sim;Object.assign(player,{drive:false,x:-981-34,z:-1068+2,yaw:Math.PI/2,view:0,pitch:-.05});player.y=player.world.ground(player.x,player.z,undefined,true);sim.ui.mode()})
  return game.page
}
const state=page=>page.evaluate(()=>{
  const l=sim.ui.modes?.of('paintball'),t=l?.mirror?.last
  return {status:l?.status,playing:l?.playing,tick:t&&{t:t.t,p:t.p,s:t.s,n:t.n,y:t.y},meter:l?.mirror?.meter,card:document.querySelector('.modeCard:not([hidden])')?.innerText,
    action:sim.pastimes.look(sim.player)?.label,hud:document.querySelector('#gameHud')?.innerText,stage:window.matchday?.stage}
})
async function until(page,test,what,ms=60000){
  for(const end=Date.now()+ms;Date.now()<end;await new Promise(r=>setTimeout(r,250)))if(await page.evaluate(test))return
  throw Error('Timed out: '+what+' '+JSON.stringify(await state(page)))
}
const say=(name,value)=>console.log(name,JSON.stringify(value))
try{
  const a=await open(),b=await open({viewport:{width:390,height:700},isMobile:true,hasTouch:true})
  for(const p of [a,b])await until(p,()=>window.matchday?.stage==='ready'&&sim.ui.modes?.of('paintball').status,'the stadium and the relay',90000)
  say('action',(await state(a)).action)
  await a.evaluate(()=>sim.pastimes.look(sim.player).use(.3,performance.now()))
  await until(b,()=>document.querySelector('.modeCard:not([hidden])'),'the invitation',20000)
  await b.screenshot({path:dir+'/card.png'})
  await until(a,()=>sim.ui.modes.of('paintball').playing&&sim.ui.modes.of('paintball').mirror?.last?.p===1,'the game',100000)
  // Held keys keep the place while the other page is busy.
  await a.keyboard.down('Space');await a.keyboard.down('KeyW')
  await a.waitForTimeout(1500);await a.screenshot({path:dir+'/play.png'})
  // C and R belong to the game here, not to the settings and the radio.
  await a.keyboard.down('KeyC');await a.keyboard.press('KeyR');await a.waitForTimeout(1500);await a.screenshot({path:dir+'/duck.png'});await a.keyboard.up('KeyC')
  assert.equal(await a.evaluate(()=>!!document.querySelector('dialog[open]')||sim.ui.paused),false,'no menu over the game')
  const playing=await state(a),watching=await state(b)
  say('playing',playing);say('watching',watching)
  assert.ok(playing.meter.answers>5,'the relay answers the stick')
  assert.equal(watching.playing,false);assert.ok(watching.tick,'a spectator gets the game')
  await b.evaluate(()=>sim.pastimes.look(sim.player).use(.3,performance.now()))
  await until(b,()=>sim.ui.modes.of('paintball').playing&&sim.ui.modes.of('paintball').mirror?.ready,'the free place')
  await b.waitForTimeout(2500);await b.screenshot({path:dir+'/joined.png'})
  const [x,y]=await Promise.all([state(a),state(b)])
  assert.equal(x.status.people.length,2);assert.deepEqual(x.status.people,y.status.people)
  // Leaving gives the place back to a bot.
  await b.evaluate(()=>sim.games.open());await b.waitForSelector('#gameDesk[open]')
  await b.evaluate(()=>[...document.querySelectorAll('#gameDesk footer button')].at(-1).click())
  await until(a,()=>sim.ui.modes.of('paintball').status.people.length===1,'the place given back',15000)
  say('errors',all.map(g=>g.errors));assert.ok(all.every(g=>!g.errors.length))
  console.log('ok')
}finally{await browser.close();await servers.stop()}
