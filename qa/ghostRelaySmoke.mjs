// Two normal launches. Only --production connects to the public city.
// Verify a real car's flag at the receiving end without logging other players.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {launch} from './harness.mjs'
import {previewServer,relayServer,relayInit} from './servers.mjs'
import {revision} from '../src/cityWire.ts'

const args=process.argv.slice(2)
assert.ok(!args.length||args.length===1&&args[0]==='--production','Use no arguments or --production')
const production=args.length===1
const browser=await launch()
let server,relay
try{
  if(!production){
    server=await previewServer()
    relay=await relayServer({origins:[server.url]})
  }
  const origin=server?.url??'https://vltansky.com'
  const socketOrigin=relay?.url??'wss://zp-multiplayer.vl-tansky.workers.dev'
  const errors=[]
  async function until(test,label){
    const end=Date.now()+150000
    while(!test()){
      assert.ok(Date.now()<end,'Timed out waiting for '+label)
      await delay(200)
    }
  }
  async function join(path,onPose){
    const page=await browser.newPage({viewport:{width:960,height:600}})
    if(relay){
      const init=relayInit(relay.port)
      await page.addInitScript(init.script,init.arg)
    }
    page.on('pageerror',e=>errors.push(e.name))
    const self={name:undefined,ghost:false,connected:false}
    page.on('websocket',ws=>{
      const url=new URL(ws.url())
      if(url.origin!==socketOrigin||url.searchParams.get('v')!==revision)return
      ws.on('close',()=>{self.connected=false})
      ws.on('framesent',({payload})=>{
        if(typeof payload!=='string'||!payload.startsWith('{'))return
        const p=JSON.parse(payload)
        if(p.type==='pose'&&p.model>=0)self.ghost=p.ghost===true
      })
      ws.on('framereceived',({payload})=>{
        if(typeof payload!=='string'||!payload.startsWith('{'))return
        const msg=JSON.parse(payload)
        if(msg.type==='welcome'){self.name=msg.name;self.connected=true}
        if(msg.type==='poses'&&onPose)for(const pose of msg.list)onPose(pose)
      })
    })
    // Wix serves both routes. Vite preview requires the trailing slash.
    const response=await page.goto(origin+(production?path:'/zp/?multiplayer=local'))
    assert.ok(response?.ok(),path+' HTTP '+response?.status())
    await page.locator('#invite').or(page.locator('#cityStatus')).first().waitFor({state:'attached',timeout:120000})
    if(await page.locator('#invite').isVisible())await page.keyboard.press('Enter')
    await until(()=>self.connected&&self.ghost,path+' to send a protected spawn')
    console.log('Connected and sent a protected spawn',page.url())
    return self
  }
  let driver,received
  const observer=await join('/zp/',pose=>{
    if(driver?.name===pose.name&&pose.model>=0)received=pose.ghost===true
  })
  driver=await join('/zp')
  // Stationary clients resend periodically. Ignore samples before identification.
  await until(()=>received!==undefined,'the observer to receive the second car')
  assert.ok(observer.connected&&driver.connected&&observer.name!==driver.name)
  assert.equal(received,true,'Driver sent ghost:true but the observer received a solid car')
  assert.deepEqual(errors,[])
  console.log('PASS',socketOrigin,'two distinct clients, protected spawn received')
}finally{
  await browser.close()
  await relay?.stop()
  await server?.stop()
}
