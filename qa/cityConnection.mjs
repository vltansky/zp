import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {acceptTerms,bundle,chatShell} from './mount.mjs'

// Emulate the public origin entirely in Chrome. No relay or statistics traffic leaves this test.
const script=await bundle(`
  import {multiplayer} from './src/multiplayer.ts'
  import {telemetry} from './src/telemetry.ts'
  window.reportLag=()=>telemetry.lag.flush()
  window.ui={atlas:{},player:{drive:false},release(){},toast(){},pictureLost:()=>!!window.pictureLost}
  multiplayer(window.ui,{follow(){},guests(){},forget(){}},{add(){}})
`)

// Chrome runs a hidden page's timers once a minute, longer than the relay's 30 s
// limit. A stopped page clock is the harsher case: the ping must still go out.
async function hiddenPing(browser){
  const page=await browser.newPage()
  await page.addInitScript(acceptTerms)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="zp-relay" content="wss://relay.invalid/">'+chatShell}))
  await page.goto('https://www.vltansky.com/zp/')
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.evaluate(()=>{
    window.fetch=async()=>{throw Error('offline')}
    window.pings=0
    window.sockets=0
    window.WebSocket=class {
      static OPEN=1
      readyState=1
      constructor(){sockets++}
      send(data){if(data==='ping')window.pings++}
      close(){}
    }
  })
  await page.addScriptTag({content:script})
  await page.evaluate(()=>document.querySelector('#cityMenu')?.close())
  const pings=()=>page.evaluate(()=>window.pings)
  const deadline=performance.now()+29000
  while(await pings()<2&&performance.now()<deadline)await new Promise(r=>setTimeout(r,250))
  assert.equal(await page.evaluate(()=>sockets),1)
  assert.ok(await pings()>=2,'a hidden tab must ping within the relay limit')
  assert.deepEqual(errors,[])
}

// Without workers the page's own timer keeps the heartbeat, so its clock drives this run.
async function outages(browser){
  const page=await browser.newPage()
  await page.addInitScript(acceptTerms)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="zp-relay" content="wss://relay.invalid/">'+chatShell}))
  await page.goto('https://www.vltansky.com/zp/')
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.evaluate(()=>{
    window.Worker=class{constructor(){throw Error('no workers')}}
    window.events=[]
    window.confirmations=[]
    window.fetch=async(_,options)=>{
      // The relay takes events in batches: what they share once, then each one's own values.
      const {common,events:batch}=JSON.parse(options.body)
      for(const {event,run_ms,data} of batch){
        const properties={...common,run_ms,...data}
        const {code,reason,duration_ms,attempts,automation,probe}=properties
        if(event==='zp_chat_confirmed')confirmations.push(properties)
        events.push({event,code,reason,duration_ms,attempts,automation,probe})
        if(event==='zp_reconnect')window.recovery=properties
        if(event==='zp_lag')window.lag=properties
      }
      throw Error('offline')
    }
    window.sockets=[]
    window.WebSocket=class {
      static OPEN=1
      readyState=1
      constructor(){sockets.push(this)}
      send(raw){
        if(raw!=='ping')this.last=JSON.parse(raw)
        if(raw==='ping'&&this.reply){
          this.reply=false
          setTimeout(()=>this.onmessage({data:'pong'}),150)
        }
      }
      close(){}
      welcome(roomId){this.onmessage({data:JSON.stringify({type:'welcome',roomId,name:'self',chat:true,roster:[]})})}
    }
  })
  await page.addScriptTag({content:script})
  assert.deepEqual(errors,[])
  await page.evaluate(async()=>{
    const menu=document.querySelector('#cityMenu')
    if(menu?.open)await new Promise(done=>{
      menu.addEventListener('close',done,{once:true})
      menu.close()
    })
    sockets[0].welcome()
  })
  const event=data=>page.evaluate(data=>sockets[0].onmessage({data:JSON.stringify(data)}),data)
  await event({type:'join',name:'other'})
  assert.deepEqual(await page.evaluate(()=>ui.room.names),['self','other'])
  await event({type:'leave',name:'other'})
  assert.deepEqual(await page.evaluate(()=>ui.room.names),['self'])
  await page.evaluate(()=>{
    Math.random=()=>.5
    sockets[0].onclose({code:4004,reason:'peer_rate'})
  })
  assert.deepEqual(await page.evaluate(()=>ui.room.names),[])
  await page.clock.runFor(999)
  assert.equal(await page.evaluate(()=>sockets.length),1)
  await page.clock.runFor(1)
  // A stale welcome from the first socket must not complete this outage.
  await page.evaluate(()=>{
    sockets[0].welcome()
    sockets[1].onclose({code:1006,reason:'private'})
  })
  await page.clock.runFor(2000)
  assert.equal(await page.evaluate(()=>events.some(e=>e.event==='zp_reconnect')),false)
  await page.clock.runFor(125)
  await page.evaluate(()=>{
    sockets[2].welcome()
    document.querySelector('#connection').click()
    sockets[2].onclose({code:1000})
  })
  await page.clock.runFor(5000)
  const records=await page.evaluate(()=>events)
  assert.equal(await page.evaluate(()=>sockets.length),3)
  assert.ok(records.every(e=>e.automation==='yes'&&e.probe==='yes'))
  assert.deepEqual(records.map(e=>e.event),['zp_open','zp_connected','zp_disconnect','zp_fault','zp_fault','zp_reconnect'])
  assert.deepEqual(records.at(-1),{event:'zp_reconnect',code:4004,reason:'peer_rate',
    duration_ms:3125,attempts:2,automation:'yes',probe:'yes'})
  await page.evaluate(()=>document.querySelector('#connection').click())
  await page.evaluate(()=>sockets[3].welcome('before'))
  // A repeated echo, a peer with the same sequence and rejection must not
  // increase the confirmed count or pass any message fields to analytics.
  await page.evaluate(()=>{
    const socket=sockets[3]
    const submit=()=>{
      document.querySelector('#speak').click()
      const input=document.querySelector('#message')
      input.value='private-draft'
      input.form.requestSubmit()
    }
    const echo=(name,type='chat')=>socket.onmessage({data:JSON.stringify({...socket.last,name,type})})
    submit()
    echo('other')
    if(confirmations.length)throw Error('counted peer')
    echo('self')
    echo('self')
    submit()
    echo('self','reject')
    submit()
    echo('self')
  })
  const confirmed=await page.evaluate(()=>confirmations)
  assert.deepEqual(confirmed.map(p=>p.sequence),[1,2])
  assert.ok(confirmed.every(p=>!('text' in p||'name' in p||'id' in p)))
  assert.ok(!JSON.stringify(confirmed).includes('private-draft'))
  // A room reset closes all transports together. The first retry should be
  // staggered and the old socket must never take ownership back.
  await page.evaluate(()=>{
    Math.random=()=>.5
    sockets[3].onclose({code:1006,reason:''})
  })
  await page.clock.runFor(149)
  assert.equal(await page.evaluate(()=>sockets.length),4)
  await page.clock.runFor(1)
  assert.equal(await page.evaluate(()=>sockets.length),5)
  await page.evaluate(()=>{
    sockets[3].welcome('stale')
    sockets[4].welcome('after')
  })
  assert.deepEqual(await page.evaluate(()=>[recovery.room_changed,recovery.duration_ms]),[1,150])
  assert.ok(!JSON.stringify(await page.evaluate(()=>recovery)).includes('after'))
  // Route an actual heartbeat through the browser's socket handlers and
  // inspect the outgoing statistics payload before the client times out.
  await page.evaluate(()=>{sockets[4].reply=true})
  await page.clock.runFor(10150)
  await page.clock.runFor(41000)
  // Even without a close acknowledgement a dead socket must be replaced.
  await page.clock.runFor(1000)
  assert.equal(await page.evaluate(()=>sockets.length),6)
  await page.evaluate(()=>sockets[4].onclose({code:1006,reason:''}))
  assert.equal(await page.evaluate(()=>events.filter(e=>e.event==='zp_disconnect').at(-1).reason),'client_timeout')
  // The summary normally waits five minutes or for the page to hide.
  await page.evaluate(()=>reportLag())
  assert.deepEqual(await page.evaluate(()=>[lag.pongs,lag.rtt_avg_ms,lag.gaps,lag.probe]),[1,150,0,'yes'])
  assert.deepEqual(await page.evaluate(()=>[lag.network_pongs,lag.network_rtt_max_ms,lag.stalled_pongs,lag.browser_stalls]),[1,150,0,0])
  await page.clock.runFor(1000)
  await page.evaluate(()=>sockets[5].onclose({code:4001,reason:'version'}))
  await page.clock.runFor(31000)
  assert.equal(await page.evaluate(()=>sockets.length),6)
  assert.equal(await page.evaluate(()=>events.filter(e=>e.event==='zp_reconnect').length),2)
  // An outdated client requests a reload instead of reconnecting to the same relay.
  assert.deepEqual(await page.evaluate(()=>{
    let reload=false
    window.addEventListener('zp-reload-requested',()=>{reload=true},{once:true})
    document.querySelector('#connection').click()
    return [reload,sockets.length]
  }),[true,6])
  // A fresh join after a page restore can span multiple visibility and network changes.
  await page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
    Math.random=()=>0
    sockets[6].onclose({code:1006,reason:'private'})
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(60000)
  assert.equal(await page.evaluate(()=>sockets.length),7)
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'onLine',{configurable:true,value:false})
    window.dispatchEvent(new Event('offline'))
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(60000)
  assert.equal(await page.evaluate(()=>sockets.length),7)
  await page.evaluate(()=>{
    delete navigator.onLine
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('online'))
  })
  await page.clock.runFor(250)
  assert.equal(await page.evaluate(()=>sockets.length),8)
  await page.evaluate(()=>sockets[7].onclose({code:1006,reason:'private'}))
  await page.clock.runFor(1600)
  assert.equal(await page.evaluate(()=>sockets.length),9)
  assert.deepEqual(await page.evaluate(()=>events.filter(e=>e.event==='zp_join_failed').map(e=>e.reason)),['transport'])
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true})
    sockets[8].onclose({code:1006,reason:'private'})
    document.querySelector('#connection').click()
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(31000)
  assert.equal(await page.evaluate(()=>sockets.length),9)
  assert.deepEqual(errors,[])
}

// A page whose WebGL context is gone cannot play. It must neither take a seat
// when the recovery note closes the title nor keep one it already has.
async function lostPicture(browser){
  const page=await browser.newPage()
  await page.addInitScript(acceptTerms)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="zp-relay" content="wss://relay.invalid/">'+chatShell+'<dialog id="cityMenu"></dialog>'}))
  const open=async lost=>{
    await page.goto('https://www.vltansky.com/zp/')
    await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
    await page.evaluate(lost=>{
      window.Worker=class{constructor(){throw Error('no workers')}}
      window.fetch=async()=>{throw Error('offline')}
      window.pictureLost=lost
      window.sockets=[]
      window.WebSocket=class {
        static OPEN=1
        readyState=1
        constructor(){this.closed=false;sockets.push(this)}
        send(){}
        close(){this.closed=true}
      }
      document.querySelector('#cityMenu').showModal()
    },lost)
    await page.addScriptTag({content:script})
    // The native close event starts the connection and is not driven by page.clock.
    await page.evaluate(()=>new Promise(resolve=>{
      const menu=document.querySelector('#cityMenu')
      menu.addEventListener('close',()=>resolve(),{once:true})
      menu.close()
    }))
    await page.clock.runFor(1000)
  }
  const sockets=()=>page.evaluate(()=>window.sockets.map(s=>s.closed))
  await open(true)
  assert.deepEqual(await sockets(),[],'a lost page must not join from the title')
  await page.evaluate(()=>document.querySelector('#connection').click())
  await page.clock.runFor(40000)
  assert.deepEqual(await sockets(),[],'a lost page must not join by the button')
  await open(false)
  assert.deepEqual(await sockets(),[false])
  await page.evaluate(()=>{window.pictureLost=true})
  await page.clock.runFor(11000)
  assert.deepEqual(await sockets(),[true],'a lost page must give its seat back')
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.clock.runFor(60000)
  assert.deepEqual(await sockets(),[true],'a lost page must not reconnect')
  assert.notEqual(await page.evaluate(()=>sessionStorage.getItem('zp-solo')),'1','the reload must return to the city')
  assert.deepEqual(errors,[])
}

// Solo must be a choice for this visit. Neither the handbrake after a click on
// the bar, nor a press on an earlier day, nor a page restored behind the open
// menu may leave a player alone.
async function soloVisit(browser){
  const context=await browser.newContext()
  const errors=[]
  await context.route('**/*',r=>r.fulfill({contentType:'text/html',body:
    '<meta name="zp-relay" content="wss://relay.invalid/">'+chatShell+'<dialog id="cityMenu"></dialog>'}))
  const visit=async(page,before)=>{
    await page.goto('https://www.vltansky.com/zp/')
    await page.evaluate(()=>{
      window.fetch=async()=>{throw Error('offline')}
      window.sockets=[]
      window.WebSocket=class {
        static OPEN=1
        readyState=1
        constructor(){sockets.push(this)}
        send(){}
        close(){}
      }
    })
    if(before)await page.evaluate(before)
    await page.addScriptTag({content:script})
  }
  const open=async()=>{
    const page=await context.newPage()
    await page.addInitScript(acceptTerms)
    page.on('pageerror',e=>errors.push(e.message))
    return page
  }
  const sockets=page=>page.evaluate(()=>window.sockets.length)
  const label=page=>page.locator('#connection').innerText()
  const page=await open()
  // Older versions kept the choice for every later visit.
  await visit(page,()=>localStorage.setItem('zp-solo','1'))
  assert.equal(await sockets(page),1,'a solo choice from an earlier visit must not keep the player alone')
  await page.locator('#connection').click()
  assert.equal(await label(page),'У місто')
  await visit(page)
  assert.equal(await sockets(page),0,'a reload keeps the solo choice of this visit')
  await page.locator('#connection').click()
  assert.equal(await sockets(page),1)
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  assert.equal(await label(page),'У соло','the handbrake must not press the clicked button again')
  // The keyboard alone still works, and keeps its place in the tab order.
  await page.locator('#connection').focus()
  await page.keyboard.press('Enter')
  assert.equal(await label(page),'У місто')
  assert.equal(await page.evaluate(()=>document.activeElement.id),'connection')
  // A new tab is a new visit.
  const next=await open()
  await visit(next)
  assert.equal(await sockets(next),1,'a new visit starts in the city')
  // Restored from the back-forward cache behind the menu: closing it joins again.
  await next.evaluate(()=>{
    window.dispatchEvent(new Event('pagehide'))
    document.querySelector('#cityMenu').showModal()
    window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
  })
  assert.equal(await sockets(next),1,'the title takes no seat')
  await next.evaluate(()=>new Promise(resolve=>{
    const menu=document.querySelector('#cityMenu')
    menu.addEventListener('close',()=>resolve(),{once:true})
    menu.close()
  }))
  assert.equal(await sockets(next),2,'closing the menu after a restore must join the city')
  assert.deepEqual(errors,[])
  await context.close()
}

await withBrowser(browser=>Promise.all([hiddenPing(browser),outages(browser),lostPicture(browser),soloVisit(browser)]))

// Simulate the provider at the network boundary. Normal joins never load it,
// and a verified retry must not forward the provider's token to the socket.
await withBrowser(async browser=>{
  for(const width of [1280,390]){
    const page=await browser.newPage({viewport:{width,height:800}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(acceptTerms)
    const host='zp-multiplayer.vl-tansky.workers.dev'
    const ticket='12345678-2222-3333-4444-555555555555'
    let loads=0
    await page.route('**/*',route=>{
      const request=route.request()
      const url=new URL(request.url())
      if(url.hostname==='challenges.cloudflare.com'){
        loads++
        return route.fulfill({contentType:'application/javascript',body:`
          window.turnstile={render(el,options){window.verify=()=>options.callback('proof');return 'id'},remove(){}}
        `})
      }
      if(url.pathname==='/verify'){
        assert.equal(request.postData(),'proof')
        return route.fulfill({body:ticket,headers:{'access-control-allow-origin':'https://www.vltansky.com'}})
      }
      return route.fulfill({contentType:'text/html',body:'<meta name="zp-relay" content="wss://'+host+'/">'+chatShell})
    })
    await page.goto('https://www.vltansky.com/zp/')
    await page.evaluate(()=>{
      window.sockets=[]
      window.WebSocket=class {
        constructor(url){this.url=url;sockets.push(this)}
        close(){}
      }
    })
    await page.addScriptTag({content:script})
    await page.evaluate(()=>document.querySelector('#cityMenu')?.close())
    await page.waitForFunction(()=>sockets.length===1)
    assert.equal(loads,0)
    await page.evaluate(()=>sockets[0].onclose({code:4006}))
    await page.waitForFunction(()=>!!window.verify)
    await page.evaluate(()=>verify())
    await page.waitForFunction(()=>sockets.length===2)
    assert.equal(await page.evaluate(()=>sockets[1].url.searchParams.get('ticket')),ticket)
    assert.equal(await page.locator('dialog[aria-label]').count(),0)
    await page.evaluate(()=>sockets[1].onclose({code:4006}))
    assert.equal(loads,1)
    assert.deepEqual(errors,[])
    await page.close()
  }
})
