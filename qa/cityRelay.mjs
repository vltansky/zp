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
      const socket=new WebSocket(relay+'/?damage=1&v='+revision)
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
    const hit={type:'strike',kind:'sign',x:1,z:2,angle:1,power:7}
    a.socket.send(JSON.stringify(hit))
    if((await b.wait('strike')).kind!=='sign')throw Error('missing sign')
    const c=connect()
    if((await c.wait('welcome')).damage?.[0]?.x!==1)throw Error('late join lost sign')
    c.socket.close()
    b.socket.send(JSON.stringify({...hit,x:500}))
    if((await b.wait('repair')).key!=='sign/50000/200')throw Error('remote damage allowed')
    const npc={type:'npc',seq:1,time:3,cars:[Array(13).fill(1)],people:[Array(16).fill(2)]}
    a.socket.send(JSON.stringify(npc))
    a.socket.send(JSON.stringify(npc))
    const crowd=await b.wait('npc')
    await new Promise(r=>setTimeout(r,200))
    if(b.events.filter(e=>e.type==='npc').length!==1||crowd.cars[0].length!==13)throw Error('npc relay '+JSON.stringify(crowd))
    // A modified client skips the check in the page, so the relay repeats it.
    b.socket.send(JSON.stringify({type:'chat',id:1,text:'х у й'}))
    if((await b.wait('reject')).reason!=='moderation')throw Error('swearing passed')
    for(let id=1;id<=4;id++)a.socket.send(JSON.stringify({type:'chat',id,name:'fake',text:'Привіт'}))
    await a.wait('reject')
    a.socket.close()
    await b.wait('leave')
    return {name:first.name,messages:b.events.filter(e=>e.type==='chat')}
  },[revision,servers.relay.url])
  assert.equal(result.messages.length,3)
  assert.ok(result.messages.every(e=>e.name===result.name&&e.text==='Привіт'))
  console.log('Three sockets passed: damage, late join, rejection, pose, npc, chat, rate limit, leave')
})}finally{await servers.stop()}
