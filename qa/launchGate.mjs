import assert from 'node:assert/strict'
import {passLobby,withBrowser,watchErrors,shot,visitor} from './harness.mjs'
import {serverFor} from './servers.mjs'
import {defaultSeason} from '../src/season.ts'

// Network requests of the plain page, without ?qa: `node qa/launchGate.mjs [url] [dir] [--measure] [--only=phone]`.
// A page left alone may fetch only the light flight, and a phone after a moment also
// the map and the game's code, which it does not run. Everything else of the city, bundles, models,
// scans and music wait for a trusted gesture. --measure prints the idle
// download of any build, including one older than the gate, and stops.
const args=process.argv.slice(2),measure=args.includes('--measure')
const only=args.find(a=>a.startsWith('--only='))?.slice(7)
const [url,dir]=args.filter(a=>!a.startsWith('--'))
const server=await serverFor(url,'preview')
const heavy=/\.(bin|glb|mp3|png|jpg)$|\/(main|firstDrive|sobornyiTrees)-[^/]*\.js$|\.webp$/
// The poster and the touch icon belong to the embedded flight.
const light=/april-menu|arrival|zaporizhzhia-arms|\/lobby\//
const early=/\/city-[^/]*\.bin$|\/main-[^/]*\.js$/
const idle=measure?20000:4000

async function visit(browser,{hash='',init=[visitor.init],setup,context={}}={}){
  const page=await browser.newPage({viewport:{width:960,height:600},userAgent:init.length?visitor.userAgent:undefined,...context})
  page.setDefaultTimeout(240_000)
  const errors=watchErrors(page),client=await page.context().newCDPSession(page)
  const names=new Map(),loaded=[]
  await client.send('Network.enable')
  client.on('Network.requestWillBeSent',e=>names.set(e.requestId,new URL(e.request.url).pathname))
  client.on('Network.loadingFinished',e=>loaded.push([names.get(e.requestId),e.encodedDataLength]))
  for(const script of init)await page.addInitScript(script)
  await setup?.(page)
  await page.goto(server.game+hash,{waitUntil:'domcontentloaded'})
  const city=()=>[...names.values()].filter(n=>heavy.test(n)&&!light.test(n))
  // A premature poster request may be cancelled once the inline script runs.
  // Count requests, even those missing from Network.loadingFinished.
  const posters=()=>[...names.values()].filter(path=>path.includes('/arrival-')&&path.endsWith('.webp'))
  return {page,errors,city,loaded,posters}
}
const size=list=>+(list.reduce((n,[,bytes])=>n+bytes,0)/1024).toFixed(1)
const table=list=>Object.fromEntries(list.map(([n,b])=>[n,+(b/1024).toFixed(1)]))
const requested=page=>page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>/\/(city|opening|april)-/.test(e.name)))

try{
  await withBrowser(async browser=>{
    for(const [name,context] of [['desktop',{}],['phone',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]]){
      if(only&&only!==name)continue
      const {page,errors,city,loaded,posters}=await visit(browser,{context,hash:name==='phone'?'?fbclid=sample':''})
      // Scripted events must not count as a visitor.
      await page.evaluate(()=>{
        for(const type of ['pointermove','pointerdown','keydown'])window.dispatchEvent(new Event(type))
      })
      await page.waitForTimeout(idle)
      console.log(name,'idle for',idle/1000,'s:',loaded.length,'requests,',size(loaded),'KB',
        measure?city().length+' heavy':table(loaded))
      await shot(page,dir,name+'-title')
      if(measure){await page.close();continue}
      if(name==='phone'){
        assert.ok(city().length>=2&&city().every(path=>early.test(path)),'a phone gets only the map and the code early: '+city())
        assert.equal(await page.locator('#game').evaluate(c=>c.width),300,'and runs nothing of it')
        assert.equal(await page.locator('.loadTrack span').textContent(),'0%')
      }else assert.deepEqual(city(),[],name+' downloads nothing heavy before a gesture')
      assert.ok(await page.locator('#lobby .open .go').isVisible(),'the lobby offers a start')
      assert.equal(await page.evaluate(()=>!!window.zpArrival),true)
      assert.equal(await page.locator('#loading iframe,#loading canvas').count(),0)
      const pictures=posters()
      assert.equal(pictures.length,5,name+' loads only the poster and four building layers')
      for(const path of pictures){
        assert.equal(path.includes('/arrival-winter-'),defaultSeason==='winter',path)
        assert.equal(path.includes('-portrait-'),name==='phone',path)
      }
      const start=Date.now()
      if(name==='desktop')await page.mouse.move(300,300)
      else await page.touchscreen.tap(195,420)
      await requested(page)
      // Loading begins behind the lobby, and further input must not activate a starter scene.
      await page.waitForFunction(()=>window.zpArrival&&document.querySelector('.loadTrack span')?.textContent!=='0%')
      if(name==='desktop')await page.keyboard.press('w')
      assert.equal(await page.locator('#driveStart').count(),0)
      assert.ok(city().some(path=>/city-.*bin$/.test(path)))
      assert.ok(!city().some(path=>/(april|opening)-.*bin$/.test(path)))
      console.log(name,'first map downloaded after',((Date.now()-start)/1000).toFixed(1),'s')
      await passLobby(page)
      await page.waitForFunction(()=>localStorage.getItem('zp-played')==='1')
      await shot(page,dir,name+'-flight')
      if(name==='desktop'){
        // The next visit starts loading without any input.
        await page.reload({waitUntil:'domcontentloaded'})
        await passLobby(page)
        // CacheStorage can satisfy the whole survey without a resource timing
        // entry. Wait for the city to replace the flight on either path.
        await page.locator('#loading').waitFor({state:'detached'})
        assert.equal(await page.locator('#invite').count(),0,'a returning player is not asked again')
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
    if(measure||only)return
    // Automated visits and link previews wait even on a place link.
    const bot=await visit(browser,{hash:'#damba',init:[]})
    await bot.page.waitForTimeout(idle)
    assert.deepEqual(bot.city(),[],'a robot never downloads the city')
    await bot.page.close()
    // A person's place link loads directly, but only once somebody can see it.
    const hidden=await visit(browser,{hash:'#damba',init:[visitor.init,()=>{
      window.background=true
      Object.defineProperty(Document.prototype,'hidden',{get:()=>window.background})
    }]})
    await hidden.page.waitForTimeout(idle)
    assert.deepEqual(hidden.city(),[],'a background tab waits')
    await hidden.page.evaluate(()=>{window.background=false;document.dispatchEvent(new Event('visibilitychange'))})
    await requested(hidden.page)
    await hidden.page.close()
    // A failed download offers a retry, which loads at once.
    let broken=true
    const failed=await visit(browser,{setup:page=>page.route(/\/(city|opening|april)-/,route=>broken?route.abort():route.continue())})
    await failed.page.mouse.move(300,300)
    const retry=failed.page.getByRole('button',{name:'Повторити',exact:true})
    await retry.waitFor()
    broken=false
    await Promise.all([failed.page.waitForEvent('load'),retry.click()])
    await requested(failed.page)
    await failed.page.close()
    console.log('Robot, background tab and retry checked')
  })
}finally{await server.stop()}
