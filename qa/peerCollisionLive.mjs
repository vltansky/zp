// Two Chromes and the local relay: one player drives into the other's car.
//   node qa/peerCollisionLive.mjs [out-dir]
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {launch} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

const [out='dist/peer-collision']=process.argv.slice(2),servers=await cityServers(),errors=[],players=[]
await mkdir(out,{recursive:true})
async function player(){
  const browser=await launch(),page=await browser.newPage({viewport:{width:640,height:420}})
  page.setDefaultTimeout(180_000)
  page.on('pageerror',e=>errors.push(e.message))
  const {script,arg}=relayInit(servers.relay.port)
  await page.addInitScript(script,arg)
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',servers.dev.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&document.querySelector('#cityStatus').textContent.includes('Гість'))
  return {page,browser}
}
// Out of spawn protection, `back` metres behind the opening place.
const put=back=>{
  const p=sim.player
  window.home??=[p.x,p.z,p.yaw]
  const [x,z,yaw]=window.home
  p.yaw=yaw;p.x=x-Math.sin(yaw)*back;p.z=z+Math.cos(yaw)*back;p.speed=p.side=0
  p.y=p.world.ground(p.x,p.z,p.y,true);p.impact=undefined
  p.protection.stop(performance.now())
  return home
}
const state=()=>{const p=sim.player;return {x:p.x,z:p.z,speed:p.speed,impact:p.impact&&{kind:p.impact.kind,strength:p.impact.strength},ghost:p.ghost}}
try{
  const began=Date.now()
  players.push(...await Promise.all([player(),player()]))
  const [a,b]=players.map(p=>p.page)
  console.log('both players in the city after',Math.round((Date.now()-began)/1000),'s')
  const home=await a.evaluate(put,24)
  await b.evaluate(h=>{window.home=h},home)
  await b.evaluate(put,0)
  await a.waitForTimeout(3000)
  const start=await b.evaluate(state)
  await a.bringToFront()
  await a.keyboard.down('w')
  await a.waitForFunction(()=>sim.player.impact?.kind==='car',undefined,{timeout:40_000,polling:50})
  await a.keyboard.up('w')
  await a.screenshot({path:out+'/hit-driver.png'})
  await b.screenshot({path:out+'/hit-other.png'})
  await a.waitForTimeout(3000)
  const [ea,eb]=[await a.evaluate(state),await b.evaluate(state)]
  await a.screenshot({path:out+'/after-driver.png'})
  const moved=Math.hypot(eb.x-start.x,eb.z-start.z),apart=Math.hypot(eb.x-ea.x,eb.z-ea.z)
  console.log(JSON.stringify({driver:ea,other:eb,moved,apart}))
  assert.equal(ea.impact?.kind,'car')
  assert.equal(eb.impact?.kind,'car','the other page felt nothing')
  assert.ok(moved>2&&apart>3.5,'the other car was not thrown')
  assert.deepEqual(errors,[])
}finally{
  for(const {browser} of players)await browser.close()
  await servers.stop()
}
