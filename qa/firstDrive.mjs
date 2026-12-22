import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer(),dir=process.argv[2]??'dist/firstDrive'
await mkdir(dir,{recursive:true})
try{
  await withBrowser(async browser=>{
    let client
    const gpuErrors=[]
    const {page,errors}=await openGame(browser,{base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',
      isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:1,
      setup:async page=>{
        page.on('console',msg=>{
          if(msg.text().includes('GL_INVALID'))gpuErrors.push(msg.text())
        })
        page.on('pageerror',e=>console.log(e.message))
        client=await page.context().newCDPSession(page)
        await client.send('Emulation.setCPUThrottlingRate',{rate:4})
        await client.send('Network.enable')
        await client.send('Network.emulateNetworkConditions',{offline:false,latency:50,downloadThroughput:2500000,uploadThroughput:500000})
      }})
    await page.locator('#loading').waitFor()
    assert.equal(await page.locator('#cityMenu[open]').count(),0)
    assert.match(await page.locator('#loading').evaluate(el=>getComputedStyle(el).backgroundImage),/arrival-/)
    assert.match(await page.locator('.loadTrack span').innerText(),/^\d+%$/)
    await page.locator('#loading canvas').waitFor()
    await page.screenshot({path:dir+'/loading.png'})
    // A driver who taps through the flight can take the wheel immediately.
    await page.touchscreen.tap(185,325)
    await page.locator('#driveStart').waitFor()
    console.log('Play ready',await page.evaluate(()=>[performance.now(),performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0)]))
    await page.locator('#loading').waitFor({state:'detached'})
    await page.screenshot({path:dir+'/drive.png'})
    const nitro=await page.locator('#driveStart #pad #Nitro').boundingBox()
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:nitro.x+nitro.width/2,y:nitro.y+nitro.height/2}]})
    await page.waitForFunction(()=>parseInt(document.querySelector('#driveStart output')?.value)>2)
    const time=await page.evaluate(()=>performance.now())
    console.log('Driving',time)
    await client.send('Emulation.setCPUThrottlingRate',{rate:1})
    await page.waitForFunction(()=>/Місто [1-9]\d?%/.test(document.querySelector('#cityProgress')?.textContent??''))
    // Sample callback time, including the first frame after the canvas swap.
    // A fast menu alone cannot catch a blocked steering or braking input.
    const gap=await page.evaluate(()=>new Promise(resolve=>{
      let last=performance.now(),worst=0
      function check(){
        const now=performance.now()
        worst=Math.max(worst,now-last)
        last=now
        if(document.querySelector('#driveStart'))requestAnimationFrame(check)
        else{clearTimeout(timer);resolve(worst)}
      }
      requestAnimationFrame(check)
      const timer=setTimeout(()=>resolve(Infinity),120000)
    }))
    console.log('Longest city loading frame (ms)',gap)
    assert.ok(gap<1000,'no second-long freeze during the unthrottled city load or handoff')
    await page.locator('#speed').waitFor()
    const speed=await page.locator('#kmh').innerText()
    console.log('Full city',speed)
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    assert.ok(parseInt(speed)>0)
    await page.screenshot({path:dir+'/full.png'})
    assert.deepEqual(gpuErrors,[])
    assert.deepEqual(errors,[])
    assert.ok(time<5000,'driving within five seconds at 20 Mbit/s')
  })
}finally{await server.stop()}
