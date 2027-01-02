// A moving player on a link that stalls and then delivers its backlog at once, as
// phones do. The relay must keep the player and another player must keep seeing it.
// Usage: node qa/cityStall.mjs
import assert from 'node:assert/strict'
import {createServer,connect} from 'node:net'
import {once} from 'node:events'
import {withBrowser} from './harness.mjs'
import {bundle,chatShell} from './mount.mjs'
import {devServer,relayServer} from './servers.mjs'

const script=await bundle(`
  import {multiplayer} from './src/multiplayer.ts'
  window.start=(z,moving)=>{
    const player={x:0,y:1,z,yaw:0,drive:true,model:0,speed:0,world:undefined}
    window.ui={player,atlas:{map:document.createElement('canvas')},traffic:true,release(){},toast(){}}
    const row=(n,w)=>Array.from({length:n},()=>Array(w).fill(1.5))
    window.snapshots=0
    const crowd={follow(){},guests(){},forget(){},receive(){},
      snapshot:seq=>{snapshots++;return {type:'npc',seq,time:1,cars:row(40,13),people:row(32,16)}}}
    const cam={updateMatrixWorld(){},position:{distanceTo:()=>99,distanceToSquared:()=>1e9}}
    const session=multiplayer(ui,crowd,{add(){}},cam)
    // As after a map jump: skip the shared spawn, which needs the real road.
    session.jump()
    setInterval(()=>{if(moving)player.x+=.2;session.frame(.016,performance.now(),true)},16)
  }
`)
const dev=await devServer()
const relay=await relayServer({origins:[dev.url]}).catch(async e=>{await dev.stop();throw e})
let held=false
const waiting=new Set()
const proxy=createServer(player=>{
  const up=connect(relay.port,'127.0.0.1')
  // Hold both directions, then let everything through together.
  const pass=(from,to)=>{
    const queue=[]
    const flush=()=>{while(queue.length)to.write(queue.shift())}
    waiting.add(flush)
    from.on('data',d=>{queue.push(d);if(!held)flush()})
    from.on('close',()=>{waiting.delete(flush);to.destroy()})
    from.on('error',()=>{})
  }
  pass(player,up);pass(up,player)
}).listen(0,'127.0.0.1')
await once(proxy,'listening')
try{await withBrowser(async browser=>{
  const join=async(port,z,moving)=>{
    const page=await (await browser.newContext()).newPage()
    page.on('pageerror',e=>console.error(e))
    await page.addInitScript(port=>{
      window.drops=[];window.left=[]
      const Native=WebSocket
      window.WebSocket=class extends Native{
        constructor(address){
          super(String(address).replace(':8787',':'+port))
          this.addEventListener('close',e=>drops.push(e.code+' '+e.reason))
          this.addEventListener('message',e=>{if(e.data.includes('"leave"'))left.push(JSON.parse(e.data).name)})
        }
      }
    },port)
    // Any small file from the dev server gives the page a real loopback origin.
    await page.goto(dev.url+'/zp/src/cityWire.ts')
    await page.evaluate(html=>{document.body.innerHTML='<meta name="zp-relay" content="ws://127.0.0.1:8787/">'+html},chatShell)
    await page.addScriptTag({content:script})
    await page.evaluate(([z,moving])=>{document.querySelector('#cityMenu')?.close();start(z,moving)},[z,moving])
    await page.waitForFunction(()=>ui.room?.names.length)
    return page
  }
  // The first player hosts the traffic for the second, the busiest sender there is.
  const phone=await join(proxy.address().port,0,true)
  const friend=await join(relay.port,20,false)
  await phone.waitForFunction(()=>snapshots>=2)
  const count=await phone.evaluate(()=>{ui.paused=true;return snapshots})
  await phone.waitForTimeout(1800)
  assert.equal(await phone.evaluate(()=>snapshots),count,'a paused host must yield traffic')
  await phone.evaluate(()=>{ui.paused=false})
  await phone.waitForFunction(n=>snapshots>n,count)
  for(const ms of [1500,2500,4000]){
    held=true
    await phone.waitForTimeout(ms)
    held=false
    for(const flush of waiting)flush()
    await phone.waitForTimeout(3000)
    console.log(`stall ${ms} ms: closed`,await phone.evaluate(()=>drops),'friend saw leave',await friend.evaluate(()=>left))
  }
  assert.deepEqual(await phone.evaluate(()=>drops),[])
  assert.deepEqual(await friend.evaluate(()=>left),[])
  console.log('A stalled player stays in the shared city')
})}finally{proxy.close();await relay.stop();await dev.stop()}
