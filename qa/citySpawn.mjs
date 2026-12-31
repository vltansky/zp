import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'
import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import {Player} from '../src/motion.ts'
import {revision} from '../src/cityWire.ts'
// Players join the public city at the opening spawn through a local relay.
// Earlier guests are plain relay clients parked exactly where the game spawns.
// One software-rendered game page at a time keeps the run within memory.
// Usage: node qa/citySpawn.mjs [output prefix] [extra query] [base URL]
// With a base URL the relay and dev server must already run (relay/README.md);
// without one the check starts both on free ports.
const [prefix=(process.env.TMPDIR||'/tmp')+'/zp-city-spawn',extra='&spawn=slots',given]=process.argv.slice(2)
const servers=await cityServers(given)
const root=servers.dev.url
const slots=extra.includes('spawn=slots')
const world=new World(JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8')))
const start=new Player(world)
start.place(world.city.places.find(p=>p.id==='april'))
assert.ok(start.toggle('opening'))
const origin={x:start.x,y:start.y,z:start.z,yaw:start.yaw}

function guest(pose){
  const socket=new WebSocket(servers.relay.url+'/?v='+revision,{headers:{Origin:new URL(root).origin}})
  let seq=0
  const send=()=>socket.readyState===WebSocket.OPEN&&socket.send(JSON.stringify({type:'pose',...pose,model:2,seq:++seq,jump:seq===1}))
  const timer=setInterval(send,1000)
  const ready=new Promise((resolve,reject)=>{
    socket.onmessage=e=>{
      const event=JSON.parse(e.data)
      if(event.type==='welcome'){send();resolve(event.name)}
    }
    socket.onerror=()=>reject(new Error('relay unavailable'))
  })
  return {ready,close(){clearInterval(timer);socket.close()}}
}

const errors=[]
async function player(viewport={width:1280,height:800}){
  const phone=viewport.width<700
  const browser=await launch()
  const page=await browser.newPage({viewport,isMobile:phone,hasTouch:phone})
  page.setDefaultTimeout(600000)
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  const relay=relayInit(servers.relay.port)
  await page.addInitScript(relay.script,relay.arg)
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off'+extra,root).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  await page.waitForFunction(()=>/Гість|гравц/.test(document.querySelector('.cityBar')?.innerText??''))
  return {page,browser}
}
const pose=page=>page.evaluate(()=>{const p=sim.player;return {x:p.x,y:p.y,z:p.z,yaw:p.yaw,drive:p.drive}})
const hud=page=>page.locator('.cityBar').innerText()
const has=(page,text)=>page.waitForFunction(text=>document.querySelector('.cityBar').innerText.includes(text),text,{timeout:20000})
// Wait until another car is drawn, then for two more frames.
const drawn=page=>page.waitForFunction(()=>sim.car.parent.children.some(g=>g!==sim.car&&g.visible&&g.children.some(c=>c.visible)),null,{timeout:30000})
  .then(()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
const guests=[]
let open
try{
  const first=guest(origin)
  guests.push(first)
  console.log('first guest',await first.ready,origin)
  open=await player()
  const {page}=open
  await page.waitForTimeout(2000)
  const second=await pose(page)
  const gap=Math.hypot(second.x-origin.x,second.z-origin.z)
  console.log('desktop',second,JSON.stringify(await hud(page)),'separation',gap.toFixed(2))
  await page.waitForSelector('.cityTag:visible',{timeout:30000})
  await drawn(page)
  await page.screenshot({path:prefix+'.png',timeout:120000})
  await page.locator('#cityChat .cityBar').screenshot({path:prefix+'-hud.png'})
  if(slots){
    assert.ok(gap>3.2,'cars overlap: '+gap)
    assert.ok(second.drive&&Math.cos(second.yaw-origin.yaw)>.9999,'the second car faces the same way')
    await has(page,'Онлайн · 2 гравці')
    // Joins and departures update the count without moving the parked player again.
    const third=guest({...origin,x:origin.x+40})
    guests.push(third)
    await third.ready
    await has(page,'Онлайн · 3 гравці')
    third.close()
    await has(page,'Онлайн · 2 гравці')
    assert.deepEqual(await pose(page),second)
    // Going solo is an explicit action, and the way back is just as clear.
    await page.locator('#connection').click()
    await has(page,'Соло')
    assert.equal(await page.locator('#connection').innerText(),'У місто')
    await page.locator('#cityChat .cityBar').screenshot({path:prefix+'-hud-solo.png'})
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('zp-solo')),'1')
    await page.locator('#connection').click()
    await has(page,'Онлайн · 2 гравці')
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('zp-solo')),'0')
  }
  await open.browser.close()
  // A phone joins while the first guest still holds the spawn.
  open=await player({width:390,height:844})
  await open.page.waitForTimeout(2000)
  const phone=await pose(open.page)
  console.log('phone',phone,JSON.stringify(await hud(open.page)))
  await drawn(open.page)
  await open.page.screenshot({path:prefix+'-mobile.png',timeout:120000})
  // Look across the lanes: a phone frames only the player's own lane.
  await open.page.evaluate(()=>{sim.player.view=-.55})
  await open.page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await open.page.screenshot({path:prefix+'-mobile-look.png',timeout:120000})
  if(slots){
    await has(open.page,'Онлайн · 2 гравці')
    assert.ok(Math.hypot(phone.x-origin.x,phone.z-origin.z)>3.2,'phone car overlaps')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',prefix)
}finally{
  for(const g of guests)g.close()
  await open?.browser.close()
  await servers.stop()
}
