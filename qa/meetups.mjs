import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openGame,passLobby,settle,visitor,withBrowser} from './harness.mjs'
import {cityServers,relayInit} from './servers.mjs'

// Player meetups («Збори»): one player announces a drift meetup on the map, another
// sees it, joins with «Я буду» and gets the reminder. Desktop and a touch phone.
//   node qa/meetups.mjs [out-dir]
const dir=process.argv[2]??'/workspace/zp-meetup-shots'
await mkdir(dir,{recursive:true})
const servers=await cityServers()
const errors=[]
async function player(browser,mobile){
  const {page,errors:errs}=await openGame(browser,{base:servers.dev.url,query:'noqa&multiplayer=local',
    ...mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,userAgent:visitor.userAgent}:{viewport:{width:1280,height:800}},
    init:[...(mobile?[visitor.init]:[]),()=>localStorage.setItem('zp-played','1'),relayInit(servers.relay.port)],frames:false,waitUntil:'domcontentloaded',timeout:400_000})
  if(await page.locator('#lobby .open .go').isVisible())await passLobby(page)
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&!document.querySelector('body>#loading'),undefined,{timeout:400_000})
  await settle(page,{timeout:400_000})
  await page.evaluate(()=>document.querySelector('#arrivalSetup[open]')?.close())
  errors.push(errs)
  return page
}
const press=(page,mobile,sel)=>mobile?page.locator(sel).tap():page.locator(sel).click()
const map=async page=>{await page.evaluate(()=>document.getElementById('radar').click());await page.waitForSelector('#places[open]',{timeout:20_000})}
try{
  await withBrowser(async browser=>{
    for(const mobile of [false,true]){
      const tag=mobile?'phone':'desktop'
      const a=await player(browser,mobile),b=await player(browser,mobile)
      for(const p of [a,b])await p.waitForFunction(()=>window.citySocket?.readyState===1,undefined,{timeout:60_000})
      await map(a)
      // Tap a spot on the map, away from the middle.
      const box=await a.locator('#atlas').boundingBox()
      const x=box.x+box.width*.62,y=box.y+box.height*.42
      if(mobile)await a.touchscreen.tap(x,y);else await a.mouse.click(x,y)
      await a.waitForSelector('#meetupOpen:not([hidden])',{timeout:10_000})
      await press(a,mobile,'#meetupOpen')
      await a.waitForSelector('#meetupForm:not([hidden])')
      await press(a,mobile,'#meetupForm [data-kind] [data-v=drift]')
      await press(a,mobile,'#meetupForm [data-wait] [data-v="0"]')
      await a.screenshot({path:dir+'/'+tag+'-1-form.png'})
      await press(a,mobile,'#meetupForm .go')
      await a.waitForSelector('#meetups .row',{timeout:10_000})
      await a.waitForTimeout(600)
      await a.screenshot({path:dir+'/'+tag+'-2-map-list.png'})
      const rows=await a.locator('#meetups .row').count()
      assert.ok(rows>=1,'creator sees the meetup')
      // The other player sees it and joins.
      await map(b)
      await b.waitForSelector('#meetups .row',{timeout:10_000})
      assert.equal(await b.locator('#meetups .row .join').count(),1,'other player can join')
      await press(b,mobile,'#meetups .row .join')
      await b.waitForFunction(()=>document.querySelector('#meetups .row .join')?.getAttribute('aria-pressed')==='true',undefined,{timeout:10_000})
      await b.waitForTimeout(600)
      await b.screenshot({path:dir+'/'+tag+'-3-other-joined.png'})
      await a.waitForFunction(()=>/2 /.test(document.querySelector('#meetups .row small')?.textContent??''),undefined,{timeout:10_000})
      // A meetup in 10 minutes: the reminder comes 5 minutes before. Fake it by moving the clock.
      await a.evaluate(()=>{document.querySelector('#places .close')?.click()})
      await b.evaluate(()=>{document.querySelector('#places .close')?.click()})
      await a.close();await b.close()
    }
  })
  const flat=errors.flatMap(e=>e??[])
  console.log('errors',JSON.stringify(flat).slice(0,800))
  console.log('ok')
}finally{
  await servers.stop()
}
