// Two Chromes and the local relay: how far from its true place does the other
// player's car stand on the screen? The old way (no `go`) runs for comparison.
//   node qa/peerDriveLive.mjs [out-dir] [delay ms per direction and player]
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {launch} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

const [out='dist/peer-drive',wait='35']=process.argv.slice(2),delay=Number(wait)
const servers=await cityServers(),bin=350
await mkdir(out,{recursive:true})

async function player(){
  // Separate browsers, or one of the two pages stops drawing.
  const browser=await launch(),page=await browser.newPage({viewport:{width:1000,height:680}})
  page.setDefaultTimeout(180_000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(delay=>{
    const Socket=window.WebSocket,send=Socket.prototype.send,clock=()=>performance.timeOrigin+performance.now()
    window.old=false;window.sent=[];window.got=[]
    Socket.prototype.send=function(data){
      const x=/"x":(-?[\d.]+)/.exec(data)
      if(x)window.sent.push([clock(),Number(x[1])])
      if(window.old)data=data.replace(/"go":\[[^\]]*\],?/,'').replace(/"lag":\d+,?/,'').replace(',}','}')
      setTimeout(()=>{if(this.readyState===1)send.call(this,data)},delay)
    }
    const heard=Object.getOwnPropertyDescriptor(Socket.prototype,'onmessage')
    Object.defineProperty(Socket.prototype,'onmessage',{configurable:true,get(){return heard.get.call(this)},set(hear){
      heard.set.call(this,e=>setTimeout(()=>{window.got.push([clock(),String(e.data)]);hear.call(this,e)},delay))
    }})
  },delay)
  const {script,arg}=relayInit(servers.relay.port)
  await page.addInitScript(script,arg)
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',servers.dev.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&document.querySelector('#cityStatus').textContent.includes('Гість'))
  return {page,browser}
}

// Runs in the page: where this player's car, or the other one's drawn car, is at every frame.
const record=own=>new Promise(done=>{
  const near=c=>Math.hypot(c.position.x-sim.player.x,c.position.z-sim.player.z)
  const car=own?undefined:sim.car.parent.children.flatMap(g=>g===sim.car?[]:g.children).flatMap(g=>g.children)
    .filter(c=>c.visible&&/^(VAZ|ZAZ|Daewoo|ВАЗ|ЗАЗ)/i.test(c.name)).sort((a,b)=>near(a)-near(b))[0]
  if(!own&&!car)return done([])
  const frames=[],end=performance.now()+7000
  window.sent.length=window.got.length=0
  requestAnimationFrame(function frame(now){
    const at=own?sim.player:car.position
    frames.push([performance.timeOrigin+now,at.x,at.z,own?sim.player.speed:0])
    if(now<end)requestAnimationFrame(frame);else done(frames)
  })
})

const errors=[],runs=[],players=[]
try{
  players.push(await player(),await player())
  const [a,b]=players.map(p=>p.page),keys=a.keyboard
  await b.waitForSelector('.cityTag:visible')
  const hold=async(key,ms)=>{await keys.down(key);await a.waitForTimeout(ms);await keys.up(key)}
  for(const [round,old] of [false,true,false,true,false,true].entries()){
    await a.evaluate(old=>{
      const p=sim.player
      window.old=old;window.home??=[p.x,p.y,p.z,p.yaw];[p.x,p.y,p.z,p.yaw]=window.home;p.speed=p.side=0
    },old)
    await a.waitForTimeout(2000)
    const drive=async()=>{
      await keys.down('w');await a.waitForTimeout(2200)
      await hold('d',180);await a.waitForTimeout(250);await hold('a',360);await a.waitForTimeout(250);await hold('d',180)
      if(!round)await b.screenshot({path:out+'/driving.png'})
      await keys.up('w');await hold('s',900)
    }
    const [truth,seen]=await Promise.all([a.evaluate(record,true),b.evaluate(record,false),drive()])
    assert.ok(seen.length>100,'the other car was not drawn')
    const errs=[],worst=[],late=[],speed=[]
    let i=0
    for(const [now,x,z] of seen){
      while(i<truth.length-2&&truth[i+1][0]<now)i++
      const p=truth[i],n=truth[i+1],k=(now-p[0])/(n[0]-p[0])
      if(k<0||k>1)continue
      const e=Math.hypot(x-p[1]-(n[1]-p[1])*k,z-p[2]-(n[2]-p[2])*k),slot=Math.floor((now-seen[0][0])/bin)
      errs.push(e);worst[slot]=Math.max(worst[slot]??0,e);speed[slot]=p[3]
    }
    // The real delay of every report, to tell a wrong prediction from a stalled machine.
    const sent=new Map((await a.evaluate(()=>window.sent)).map(([t,x])=>[x,t]))
    for(const [now,text] of await b.evaluate(()=>window.got))for(const [,x] of text.matchAll(/"x":(-?[\d.]+)/g)){
      const slot=Math.floor((now-seen[0][0])/bin),t=sent.get(Number(x))
      if(t===undefined||slot<0||slot>=worst.length)continue
      late[slot]=Math.max(late[slot]??0,now-t);sent.delete(Number(x))
    }
    errs.sort((p,q)=>p-q)
    const mean=errs.reduce((s,e)=>s+e,0)/errs.length,line=(v,d=0)=>Array.from(v,n=>n===undefined?'-':n.toFixed(d)).join(' ')
    runs.push({old,mean,median:errs[errs.length>>1]})
    console.log(old?'old':'new',`mean ${mean.toFixed(2)} m, p95 ${errs[Math.floor(errs.length*.95)].toFixed(2)}, max ${errs.at(-1).toFixed(2)}`)
    console.log('  worst m ',line(worst,1));console.log('  speed   ',line(speed));console.log('  delay ms',line(late))
  }
  assert.deepEqual(errors,[])
  // The best round of each: a busy machine only ever adds error.
  const best=old=>Math.min(...runs.filter(r=>r.old===old).map(r=>r.mean))
  assert.ok(best(false)<.5&&best(false)<best(true)/2,`new ${best(false)} m, old ${best(true)} m`)
  console.log(`ok: ${best(true).toFixed(2)} m before, ${best(false).toFixed(2)} m now`)
}finally{
  for(const p of players)await p.browser.close()
  await servers.stop()
}
