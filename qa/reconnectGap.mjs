// Two Chromes drive in one city while the local relay is killed and a fresh
// one takes its place: how long is the street without the other car, how far does
// it leap, and is it ever drawn twice?
//   node qa/reconnectGap.mjs [out-dir] [--measure]   (--measure prints without asserting)
import assert from 'node:assert/strict'
import {connect,createServer} from 'node:net'
import {once} from 'node:events'
import {mkdir,writeFile} from 'node:fs/promises'
import {launch} from './harness.mjs'
import {devServer,relayInit,relayServer} from './servers.mjs'

const measure=process.argv.includes('--measure')
const out=process.argv.slice(2).find(a=>!a.startsWith('--'))??'dist/reconnect-gap'
await mkdir(out,{recursive:true})
const dev=await devServer(),errors=[],players=[]
// A cold wrangler takes many seconds, a real restart under two. The next relay
// is up beforehand, and this gate moves the players over after the outage.
let relay=await relayServer({origins:[dev.url]}),spare=await relayServer({origins:[dev.url]}),shut=false
const links=new Set()
const gate=createServer(client=>{
  if(shut)return client.destroy()
  const server=connect(relay.port,'127.0.0.1'),pair={client,server}
  links.add(pair)
  const end=()=>{links.delete(pair);client.destroy();server.destroy()}
  for(const s of [client,server])s.on('error',end).on('close',end)
  client.pipe(server).pipe(client)
}).listen(0,'127.0.0.1')
await once(gate,'listening')

async function player(){
  // Separate browsers, or one of the pages stops drawing.
  const browser=await launch(),page=await browser.newPage({viewport:{width:900,height:600}})
  players.push({browser,page})
  page.setDefaultTimeout(240_000)
  page.on('pageerror',e=>errors.push(e.message))
  const {script,arg}=relayInit(gate.address().port)
  await page.addInitScript(script,arg)
  await page.goto(new URL('/zp/?qa&multiplayer=local&traffic=off',dev.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&document.querySelector('#cityStatus').textContent.includes('Гість'))
  return page
}
// Runs in the page: the other cars on the screen at every frame.
const record=ms=>new Promise(done=>{
  const group=sim.car.parent.getObjectByName('Other players'),frames=[],start=performance.now()
  requestAnimationFrame(function frame(now){
    const cars=group.children.filter(c=>c.visible&&c.children.length).map(c=>[c.id,+c.position.x.toFixed(2),+c.position.z.toFixed(2)])
    frames.push([Math.round(now-start),window.citySocket?.readyState===1?1:0,cars])
    if(now-start<ms)requestAnimationFrame(frame);else done(frames)
  })
})
function read(frames,others){
  let blank=0,most=0,leap=0,count=0,down=0
  for(let i=1;i<frames.length;i++){
    const [t,online,cars]=frames[i],[before,,last]=frames[i-1]
    if(!online)down+=t-before
    if(!cars.length)blank+=t-before
    most=Math.max(most,cars.length)
    if(cars.length<others)count+=t-before
    for(const [id,x,z] of cars){
      const old=last.find(c=>c[0]===id)
      // Metres beyond what 25 m/s covers in the same time.
      if(old)leap=Math.max(leap,Math.hypot(x-old[1],z-old[2])-25*(t-before)/1000)
    }
  }
  return {downMs:down,blankMs:blank,fewerMs:count,most,leap:+leap.toFixed(1),longestFrame:Math.max(...frames.slice(1).map((f,i)=>f[0]-frames[i][0]))}
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const cut=()=>{for(const {client,server} of [...links]){client.destroy();server.destroy()}}
const online=()=>Promise.all(players.map(({page})=>page.waitForFunction(()=>window.citySocket?.readyState===1&&document.querySelector('#cityStatus').textContent.includes('Гість'))))
async function scene(name,outage,after,ms=9000){
  // Everyone circles near the start, so all stay in sight of each other.
  for(const [i,{page}] of players.entries()){
    await page.evaluate(i=>{
      const p=sim.player
      window.home??=[p.x,p.y,p.z,p.yaw];[p.x,p.y,p.z,p.yaw]=window.home
      p.x-=Math.sin(p.yaw)*7*i;p.z+=Math.cos(p.yaw)*7*i;p.speed=p.side=0
    },i)
  }
  await wait(2500)
  for(const {page} of players)await page.keyboard.down('w')
  await wait(900)
  const running=players.map(({page})=>page.evaluate(record,ms))
  await wait(1200)
  shut=outage>0;await after?.();cut()
  setTimeout(()=>{shut=false},outage)
  await wait(500)
  await players.at(-1).page.screenshot({path:`${out}/${name}.png`})
  for(const {page} of players)await page.keyboard.up('w')
  const frames=await Promise.all(running)
  await writeFile(`${out}/${name}.json`,JSON.stringify(frames))
  const result=frames.map(f=>read(f,players.length-1))
  console.log(name,JSON.stringify(result))
  await online()
  return result
}
try{
  for(let i=0;i<2;i++)await player()
  await players[0].page.waitForSelector('.cityTag:visible')
  const drop=await scene('same-room',0)
  await wait(31000)// the quick retry is allowed once in 30 s
  // Longer than some first retries: the others come back about two seconds later.
  const restart=await scene('restart',200,async()=>{const old=relay;relay=spare;spare=undefined;await old.stop()})
  await wait(31000)
  const gone=await scene('no-return',9000,undefined,8000)
  if(!measure){
    for(const r of [...drop,...restart]){
      // Retry delays are random. A page away for longer than 3 s empties as intended.
      if(r.downMs<2900)assert.ok(r.blankMs<=r.longestFrame,'the street emptied: '+JSON.stringify(r))
      assert.ok(r.most<=players.length-1,'a car was drawn twice: '+JSON.stringify(r))
      assert.ok(r.leap<6,'a car leapt: '+JSON.stringify(r))
    }
    assert.ok(restart.some(r=>r.downMs<2900),'no page was back in time to judge, run again')
    for(const r of gone)assert.ok(r.blankMs>1500&&r.blankMs<4800,'held cars must go after about 3 s: '+JSON.stringify(r))
    assert.deepEqual(errors,[])
  }
  console.log('errors',errors)
}finally{
  for(const p of players)await p.browser.close()
  gate.close();cut()
  await Promise.all([relay,spare,dev].map(s=>s?.stop()))
}
