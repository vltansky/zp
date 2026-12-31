import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'
import {previewServer} from './servers.mjs'

// Measure callback delivery with the main thread running at normal speed.
// The starter stops before the first full render, so its disappearance
// alone would miss the first expensive shadow and reflection passes.
function handoff(){
  return new Promise(resolve=>{
    const started=performance.now(),meter=document.querySelector('#cityProgress')
    const progress=[],frames=[],tasks=[]
    const mark=()=>progress.push({at:performance.now(),label:meter.textContent})
    const updates=new MutationObserver(mark)
    if(meter){
      mark()
      updates.observe(meter,{childList:true})
    }
    const busy=new PerformanceObserver(list=>{
      for(const task of list.getEntries())tasks.push({at:task.startTime,ms:task.duration})
    })
    busy.observe({type:'longtask'})
    const stage=()=>window.sim?'full '+sim.stats.frames:meter?.textContent??'missing starter'
    let last=started,from=stage(),handle
    const done=timeout=>{
      clearTimeout(timer)
      cancelAnimationFrame(handle)
      updates.disconnect()
      busy.disconnect()
      resolve({started,timeout,progress,frames,tasks})
    }
    const check=()=>{
      const at=performance.now(),to=stage(),game=window.sim
      frames.push({from,to,at,ms:at-last,...game&&{
        frame:game.stats.frames,keys:[...game.ui.keys],speed:game.player.speed,
        draws:game.stats.draws,triangles:game.stats.triangles,queue:game.district.queue.length
      }})
      from=to;last=at
      if(game?.stats.frames>=6)done(false)
      else handle=requestAnimationFrame(check)
    }
    const timer=setTimeout(()=>done(true),120000)
    handle=requestAnimationFrame(check)
  })
}

const server=await previewServer(),dir=process.argv[2]??'dist/firstDrive'
await mkdir(dir,{recursive:true})
try{
  await withBrowser(async browser=>{
    let client
    const gpuErrors=[]
    // As in driveReplay, expose sim without enabling the static QA camera
    // or skipping the playable opening street with the bare qa flag.
    const {page,errors}=await openGame(browser,{base:server.game,query:process.argv.includes('--low')?'benchmark=qa&graphics=low':'benchmark=qa',frames:false,waitUntil:'domcontentloaded',
      reducedMotion:'reduce',isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:1,
      // Reduced motion can remove the poster between two Playwright calls.
      // Sample it in the page before the street takes over, without delaying startup.
      init:()=>document.addEventListener('DOMContentLoaded',()=>{
        const poster=document.querySelector('#loading')
        window.openingPoster={
          visible:!!poster?.getClientRects().length,
          image:poster&&getComputedStyle(poster).backgroundImage,
          label:poster?.querySelector('.loadTrack span')?.innerText
        }
      },{once:true}),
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
    const poster=await page.evaluate(()=>window.openingPoster)
    assert.ok(poster.visible)
    assert.equal(await page.locator('#cityMenu[open]').count(),0)
    assert.match(poster.image,/arrival-/)
    assert.match(poster.label,/^\d+%$/)
    await page.screenshot({path:dir+'/loading.png'})
    // Reduced motion keeps the playable starter without a flight.
    assert.equal(await page.evaluate(()=>!!window.zpArrival),false)
    await page.locator('#driveStart').waitFor()
    // Creating another context for the full city duplicates GPU state during handoff.
    await page.evaluate(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      window.streetGL=document.querySelector('#game').getContext('webgl2')
      window.extraContexts=0
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        const result=get.call(this,type,...args)
        if(type==='webgl2'&&result&&result!==window.streetGL)window.extraContexts++
        return result
      }
    })
    console.log('Play ready',await page.evaluate(()=>[performance.now(),performance.getEntriesByType('resource').reduce((n,r)=>n+r.encodedBodySize,0)]))
    await page.locator('#loading').waitFor({state:'detached'})
    await page.screenshot({path:dir+'/drive.png'})
    const nitro=await page.locator('#driveStart #pad #Nitro').boundingBox()
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:nitro.x+nitro.width/2,y:nitro.y+nitro.height/2}]})
    await page.waitForFunction(()=>parseInt(document.querySelector('#driveStart output')?.value)>2)
    const time=await page.evaluate(()=>performance.now())
    console.log('Driving',time)
    await page.keyboard.down('w')
    await client.send('Emulation.setCPUThrottlingRate',{rate:1})
    const report=await page.evaluate(handoff)
    await writeFile(dir+'/handoff.json',JSON.stringify({driving:time,...report},null,2))
    const worst=report.frames.slice().sort((a,b)=>b.ms-a.ms)
    console.table(worst.slice(0,8))
    const gap=worst[0]?.ms??Infinity
    console.log('Longest city loading frame (ms)',gap)
    assert.ok(!report.timeout,'full city did not reach six frames within 120 seconds')
    assert.ok(report.progress.some(p=>/Завантаження міста [1-9]\d?%/.test(p.label)),'city loading progress missing')
    const full=report.frames.filter(f=>f.frame>0)
    assert.ok(full.some(f=>f.frame===1),'missed first full city frame')
    assert.ok(full.find(f=>f.frame===1).ms<50,'full city handoff must stay under 50 ms')
    assert.equal(await page.locator('#arrivalSetup[open]').count(),0,'the garage must not interrupt a drive already in progress')
    await page.locator('#speed').waitFor()
    const speed=await page.locator('#kmh').innerText()
    console.log('Full city',speed)
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    const remaining=await page.evaluate(()=>[...sim.ui.keys])
    await page.keyboard.up('w')
    for(const f of full)assert.ok(f.keys.includes('Nitro')&&f.keys.includes('KeyW'),'held inputs lost at frame '+f.frame)
    assert.ok(!remaining.includes('Nitro')&&remaining.includes('KeyW'),'lifting the pedal must leave W down')
    assert.ok(await page.evaluate(()=>!sim.ui.keys.has('KeyW')),'W stuck after release')
    assert.ok(parseInt(speed)>0)
    await page.screenshot({path:dir+'/full.png'})
    assert.ok(await page.evaluate(()=>window.streetGL===sim.renderer.getContext()&&!window.extraContexts))
    assert.deepEqual(gpuErrors,[])
    assert.deepEqual(errors,[])
    assert.ok(gap<1000,'no second-long freeze during the unthrottled city load or handoff')
    assert.ok(time<5000,'driving within five seconds at 20 Mbit/s')
  })
}finally{await server.stop()}
