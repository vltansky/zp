import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openGame,passLobby,visitor,withBrowser} from './harness.mjs'
import {previewServer,relayInit,relayServer} from './servers.mjs'
import {revision} from '../src/cityWire.ts'

// Player meetups («Збори»): a player announces a drift meetup on the map, another
// player sees it on the relay, and the browser joins another player's meetup.
//   node qa/meetups.mjs [out-dir] [desktop|phone]
const dir=process.argv[2]??'dist/qa/meetups'
const only=process.argv[3]
await mkdir(dir,{recursive:true})
const dev=await previewServer()
const relay=await relayServer({origins:[dev.url]}).catch(async e=>{await dev.stop();throw e})
const servers={dev,relay,url:dev.url,stop:async()=>{await dev.stop();await Promise.race([relay.stop(),new Promise(r=>setTimeout(r,5000))])}}
const all=[]
const pause=ms=>new Promise(r=>setTimeout(r,ms))
async function until(fn,what,ms=30000){
  const end=Date.now()+ms
  while(Date.now()<end){const v=await fn();if(v)return v;await pause(150)}
  throw new Error('Timed out: '+what)
}
function peer(){
  const ws=new WebSocket(servers.relay.url+'/?v='+revision,{headers:{Origin:new URL(servers.dev.url).origin}})
  const events=[]
  ws.onmessage=e=>{try{events.push(JSON.parse(String(e.data)))}catch{}}
  // The relay drops a player who sends nothing for 30 seconds.
  const ping=setInterval(()=>{if(ws.readyState===WebSocket.OPEN)ws.send('ping')},5000)
  ws.onclose=e=>{clearInterval(ping);events.push({type:'closed',code:e.code,reason:e.reason})}
  return {ws,events,list:()=>events.filter(e=>e.type==='meetups').at(-1)?.list??[]}
}
async function clearMeetups(){
  const base=servers.relay.url.replace('ws','http')
  const headers={Authorization:'Bearer local','content-type':'application/json'}
  const data=await (await fetch(base+'/mod/meetups',{headers})).json()
  for(const c of data.cities??[])for(const m of c.meetups??[])
    await fetch(base+'/mod',{method:'POST',headers,body:JSON.stringify({act:'unmeetup',id:m.id,city:c.city})})
}
async function capture(page,name){
  // Software rendering can leave the previous frame on screen: take a second frame.
  await page.screenshot({timeout:60000})
  await pause(800)
  await page.screenshot({path:dir+'/'+name,timeout:60000})
}
const press=async(page,mobile,sel)=>{
  await until(()=>page.evaluate(sel=>{const e=document.querySelector(sel);return !!e&&e.checkVisibility()},sel),'visible '+sel)
  await page.evaluate(sel=>{
    document.querySelector(sel).scrollIntoView({block:'center',behavior:'instant'})
  },sel)
  await pause(400)
  const at=await page.evaluate(sel=>{
    const e=document.querySelector(sel)
    const r=e.getBoundingClientRect()
    const x=r.left+r.width/2,y=r.top+r.height/2
    window.meetupClicked=false
    e.addEventListener('click',()=>{window.meetupClicked=true},{once:true})
    const hit=document.elementFromPoint(x,y)
    return {x,y,hit:!!hit&&e.contains(hit),what:hit?(hit.id||hit.className||hit.tagName):null}
  },sel)
  if(mobile)await page.touchscreen.tap(at.x,at.y)
  else await page.mouse.click(at.x,at.y)
  let clicked=false
  for(let i=0;i<40&&!clicked;i++){
    clicked=await page.evaluate(()=>window.meetupClicked)
    if(!clicked)await pause(100)
  }
  if(!clicked){
    console.log('pointer click missed',sel,JSON.stringify(at))
    assert.ok(at.hit,'button is covered: '+sel+' by '+at.what)
    await page.evaluate(sel=>document.querySelector(sel).click(),sel)
  }
}
try{
  await withBrowser(async browser=>{
    for(const mobile of [false,true]){
      const tag=mobile?'phone':'desktop'
      if(only&&only!==tag)continue
      await clearMeetups()
      const t0=Date.now(),log=m=>console.log(tag,Math.round((Date.now()-t0)/1000)+'s',m)
      const {page,errors}=await openGame(browser,{base:servers.dev.url,query:'qa&multiplayer=local&traffic=off'+(mobile?'&mobile=1':''),
        ...mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,userAgent:visitor.userAgent}:{viewport:{width:1024,height:700}},
        init:[...(mobile?[visitor.init]:[]),()=>localStorage.setItem('zp-played','1'),relayInit(servers.relay.port)],frames:false,waitUntil:'domcontentloaded',timeout:400_000})
      page.setDefaultTimeout(30000)
      let other
      try{
        await page.waitForFunction(()=>window.sim?.stats.frames>2&&!document.querySelector('body>#loading')||document.querySelector('#lobby .open .go')?.checkVisibility(),undefined,{polling:250,timeout:300_000})
        if(await page.locator('#lobby .open .go').isVisible())await passLobby(page)
        await page.waitForFunction(()=>window.sim?.stats.frames>2&&!document.querySelector('body>#loading'),undefined,{polling:250,timeout:300_000})
        await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()})
        await page.waitForFunction(()=>window.citySocket?.readyState===1,undefined,{polling:250,timeout:60000})
        log('loaded')
        // The map covers most of the 3D view. Keep the last rendered frame so
        // software rendering does not delay clicks and screenshots of the map.
        await page.evaluate(()=>{window.sim.renderer.render=()=>{}})
        other=peer()
        await until(()=>other.events.find(e=>e.type==='welcome'),'other player welcome')
        const here=await page.evaluate(()=>[window.sim.player.x,window.sim.player.z])
        await page.evaluate(()=>document.getElementById('radar').click())
        await until(()=>page.evaluate(()=>!!document.querySelector('#places[open]')),'map open')
        await until(()=>page.evaluate(sel=>!!document.querySelector(sel),'#meetupOpen'),'present #meetupOpen')
        await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'nearest'}),'#meetupOpen')
        await press(page,mobile,'#meetupOpen')
        await until(()=>page.evaluate(sel=>!!document.querySelector(sel),'#meetupForm:not([hidden])'),'present #meetupForm:not([hidden])')
        await press(page,mobile,'#meetupForm [data-spot] [data-v=here]')
        await press(page,mobile,'#meetupForm [data-kind] [data-v=drift]')
        await press(page,mobile,'#meetupForm [data-wait] [data-v="10"]')
        await until(()=>page.evaluate(()=>['#meetupForm [data-kind] [data-v=drift]','#meetupForm [data-wait] [data-v="10"]'].every(s=>document.querySelector(s)?.getAttribute('aria-pressed')==='true')),'drift and ten minutes selected')
        await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'nearest'}),'#meetupForm .go')
        log('form ready')
        await capture(page,tag+'-1-form.png')
        await press(page,mobile,'#meetupForm .go')
        await until(()=>page.evaluate(sel=>!!document.querySelector(sel),'#meetups .row'),'present #meetups .row')
        log('created')
        const made=await until(()=>other.list().find(m=>!m.mine),'other player sees meetup')
        assert.equal(made.kind,'drift')
        assert.ok(Math.hypot(made.x-here[0],made.z-here[1])<50,'meetup is where the player stands')
        other.ws.send(JSON.stringify({type:'meetup-join',id:made.id,on:true}))
        await page.waitForFunction(()=>document.querySelector('#meetups .row small')?.textContent.includes('2'),undefined,{polling:250,timeout:10000})
        // Another player's meetup, which this player joins.
        other.ws.send(JSON.stringify({type:'meetup',kind:'column',wait:10,x:Math.round(here[0]+120),z:Math.round(here[1]+80)}))
        await page.waitForFunction(()=>document.querySelectorAll('#meetups .row').length===2,undefined,{polling:250,timeout:10000})
        await press(page,mobile,'#meetups .row .join')
        await until(()=>other.list().find(m=>m.mine&&m.going===2),'other player sees the join')
        await page.evaluate(([x,z])=>{const a=window.sim.ui?.atlas;if(a){a.cx=x+60;a.cz=z+40;a.zoom=Math.max(a.zoom,.25);a.render()}},here)
        await page.evaluate(sel=>document.querySelector(sel)?.scrollIntoView({block:'nearest'}),'#meetups')
        await pause(1500)
        assert.ok(await page.locator('#meetupMarks i').count()===2,'map markers')
        const shown=await page.evaluate(()=>[...document.querySelectorAll('#meetups .row button')].map(b=>{
          const r=b.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
          return !!hit&&b.contains(hit)
        }))
        assert.ok(shown.length>0&&shown.every(Boolean),'meetup list buttons are visible: '+JSON.stringify(shown))
        await capture(page,tag+'-2-map-list.png')
        log('map and list ok')
        // Move the clock to four minutes before the start: the reminder card shows.
        await page.evaluate(()=>document.querySelector('#places')?.close())
        await page.evaluate(()=>{
          const real=Date.now.bind(Date),shift=6*60_000
          Date.now=()=>real()+shift
        })
        await until(()=>page.evaluate(sel=>!!document.querySelector(sel),'#meetupCard:not([hidden])'),'present #meetupCard:not([hidden])')
        await pause(500)
        await capture(page,tag+'-3-notification.png')
        const text=await page.locator('#meetupCard').innerText()
        assert.ok(text.includes('Збір'),text)
        log('notification ok')
        for(const m of other.list()){
          await fetch(servers.relay.url.replace('ws','http')+'/mod',{method:'POST',headers:{Authorization:'Bearer local','content-type':'application/json'},body:JSON.stringify({act:'unmeetup',id:m.id})})
        }
      }catch(e){
        console.error('FAILED',e)
        process.exitCode=1
        await capture(page,tag+'-failed.png').catch(()=>{})
        if(other)console.log('peer',JSON.stringify({state:other.ws.readyState,events:other.events.filter(e=>e.type!=='poses').slice(-20).map(e=>e.type==='welcome'?{type:e.type,name:e.name,city:e.city}:e)}).slice(0,3000))
        console.log(await page.evaluate(()=>({
          open:document.getElementById('meetupOpen')?.outerHTML,
          parent:document.getElementById('meetupOpen')?.parentElement?.id,
          visible:document.getElementById('meetupOpen')?.checkVisibility(),
          board:document.getElementById('meetups')?.outerHTML.slice(0,500),
          socket:window.citySocket?.readyState,
          dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.id)
        })).catch(()=>null))
        throw e
      }finally{
        other?.ws.close()
        if(errors?.length)all.push(...errors)
        await page.close()
      }
    }
  })
  console.log('errors',JSON.stringify(all).slice(0,1000))
  console.log('ok')
}finally{
  setTimeout(()=>process.exit(process.exitCode??0),8000).unref()
  await servers.stop()
  process.exit(process.exitCode??0)
}
