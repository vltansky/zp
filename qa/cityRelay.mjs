import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {cityServers} from './servers.mjs'
import {revision} from '../src/cityWire.ts'
// Usage: node qa/cityRelay.mjs [dev server URL]; without it a dev server and relay start on free ports.
const servers=await cityServers(process.argv[2])
try{await withBrowser(async browser=>{
  const page=await browser.newPage()
  page.on('console',m=>console.log(m.text()))
  await page.goto(new URL('/zp/src/cityWire.ts',servers.dev.url).href)
  const result=await page.evaluate(async ([revision,relay])=>{
    function connect(){
      const socket=new WebSocket(relay+'/?v='+revision)
      const events=[]
      socket.onmessage=e=>events.push(JSON.parse(e.data))
      const wait=async type=>{
        for(let i=0;i<100;i++){
          const event=events.find(e=>e.type===type)
          if(event)return event
          await new Promise(r=>setTimeout(r,50))
        }
        throw Error(type+' missing '+socket.readyState)
      }
      return {socket,wait,events}
    }
    const a=connect(),first=await a.wait('welcome'),b=connect()
    await b.wait('welcome')
    b.socket.send(JSON.stringify({type:'pose',seq:1,x:5,y:1,z:2,model:0,jump:false,yaw:1}))
    a.socket.send(JSON.stringify({type:'pose',seq:1,x:0,y:1,z:2,model:0,jump:false,yaw:1}))
    const batch=await b.wait('poses')
    if(batch.list.length!==1||batch.list[0].name!==first.name)throw Error('pose batch '+JSON.stringify(batch))
    const npc={type:'npc',seq:1,time:3,cars:[Array(13).fill(1)],people:[Array(16).fill(2)]}
    a.socket.send(JSON.stringify(npc))
    a.socket.send(JSON.stringify(npc))
    const crowd=await b.wait('npc')
    await new Promise(r=>setTimeout(r,200))
    if(b.events.filter(e=>e.type==='npc').length!==1||crowd.cars[0].length!==13)throw Error('npc relay '+JSON.stringify(crowd))
    for(let id=1;id<=4;id++)a.socket.send(JSON.stringify({type:'chat',id,name:'fake',text:'Привіт'}))
    await a.wait('reject')
    a.socket.close()
    await b.wait('leave')
    return {name:first.name,messages:b.events.filter(e=>e.type==='chat')}
  },[revision,servers.relay.url])
  assert.equal(result.messages.length,3)
  assert.ok(result.messages.every(e=>e.name===result.name&&e.text==='Привіт'))
  console.log('Two sockets passed: pose, npc, chat, rate limit, leave')
})}finally{await servers.stop()}
