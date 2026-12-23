import assert from 'node:assert/strict'
import {withBrowser,openGame,visitor} from './harness.mjs'
import {previewServer} from './servers.mjs'

const server=await previewServer()
// A returning player loads without a gesture.
const player={...visitor,init:[visitor.init,()=>{if(window===top)localStorage.setItem('zp-played','1')}]}
try{
  await withBrowser(async browser=>{
    // Slow or stuck downloads must never expose a temporary street.
    const city=Promise.withResolvers(),requests=[]
    const textures=new Set()
    const {page,errors}=await openGame(browser,{...player,base:server.game,query:'inspect=qa',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:900,height:540},setup:async p=>{
        p.on('response',r=>{
          const name=r.url().match(/arrival-(river|avenue)-[a-f0-9]+\.webp$/)?.[1]
          if(name&&r.ok())textures.add(name)
        })
        p.on('request',r=>requests.push(r.url()))
        await p.addInitScript(()=>{
          const timeout=window.setTimeout
          window.setTimeout=(callback,ms,...args)=>{
            if(ms===60000)window.fireLoadingTimeout=()=>callback(...args)
            return timeout(callback,ms,...args)
          }
          const postMessage=Worker.prototype.postMessage
          window.assemblyProgress=[]
          Worker.prototype.postMessage=function(message,...options){
            if(typeof message?.progress==='number')window.assemblyProgress.push(message.progress)
            return postMessage.call(this,message,...options)
          }
          const animate=Element.prototype.animate
          Element.prototype.animate=function(frames,options){
            if(this.id==='loading'&&options.duration===350){
              window.handoff={flight:this.querySelector('canvas')?.style.opacity,
                progress:this.querySelector('.loadTrack span')?.textContent,starter:!!document.querySelector('#driveStart')}
            }
            return animate.call(this,frames,options)
          }
        })
        await p.route('**/city-*.bin',async route=>{await city.promise;await route.continue()})
      }})
    try{
      const canvas=page.locator('#loading canvas')
      await canvas.waitFor()
      await page.waitForFunction(()=>document.querySelector("#loading canvas")?.style.opacity==="1")
      assert.equal(await page.locator('#loading iframe').count(),0)
      assert.equal(await page.locator('#cityMenu[open]').count(),0)
      const loading=page.locator('#loading .loadTrack')
      assert.equal(await loading.innerText(),'Завантаження…')
      const {x,y,width,height}=await loading.boundingBox()
      assert.ok(Math.abs(x+width/2-450)<1&&Math.abs(y+height/2-270)<1,'loading label is centered')
      assert.ok((await page.evaluate(()=>window.assemblyProgress)).includes(5),'preview begins building during the download')
      assert.ok(!requests.some(url=>url.includes('arcgis.com')))
      assert.deepEqual([...textures].sort(),['avenue','river'])
      console.log('Moving aerial before map release',await page.evaluate(()=>performance.now()))
      assert.ok(requests.some(url=>/city-.*bin$/.test(url)))
      assert.ok(requests.some(url=>/tavria\.glb-.*bin$/.test(url)))
      assert.ok(!requests.some(url=>/(april|opening)-.*bin$|firstDrive-.*js$/.test(url)))
      // At the end of the route the compositor keeps the map moving
      // while WebGL is reserved for the city's first frame.
      await page.waitForFunction(()=>document.querySelector('#loading canvas')?.getAnimations()
        .some(a=>a.playState==='running'),null,{timeout:60000})
      const transform=await canvas.evaluate(el=>getComputedStyle(el).transform)
      await page.waitForFunction(previous=>getComputedStyle(document.querySelector('#loading canvas')).transform!==previous,transform)
      await page.evaluate(()=>window.fireLoadingTimeout())
      await page.getByRole('button',{name:'Повторити',exact:true}).waitFor()
      await page.keyboard.press('w')
      assert.equal(await page.locator('#driveStart').count(),0)
      city.resolve()
      await page.waitForFunction(()=>document.querySelector('.loadTrack span')?.textContent==='100%',null,{timeout:240000})
      assert.equal(await page.locator('#loadingWarning').count(),0)
      await page.locator('#loading').waitFor({state:'detached',timeout:240000})
      assert.deepEqual(await page.evaluate(()=>window.handoff),{flight:'1',progress:'100%',starter:false})
      const stages=await page.evaluate(()=>window.assemblyProgress)
      assert.ok(stages.includes(85)&&stages.at(-1)===100,'preview receives full-city preparation and ready milestones')
      assert.equal(await page.locator('#driveStart,#cityProgress').count(),0)
      await page.keyboard.down('w')
      await page.waitForFunction(()=>Number(document.querySelector('#kmh')?.textContent)>1)
      await page.keyboard.up('w')
      assert.ok(requests.some(url=>/groundWorker-.*js$/.test(url)))
      const street=await page.evaluate(()=>({height:sim.cam.position.y,quality:sim.sky.quality,frames:sim.stats.frames}))
      await page.keyboard.press('m')
      const overview=page.locator('#overlook[open]')
      await overview.waitFor()
      await page.waitForFunction(({height,frames})=>sim.cam.position.y>height+100&&sim.stats.frames>frames,street,{timeout:120000})
      assert.ok(await page.evaluate(quality=>sim.renderer.domElement===document.getElementById('game')&&sim.sky.quality===quality,street.quality))
      assert.equal(await overview.locator('canvas').count(),0,'the map uses the game renderer')
      const overhead=await page.evaluate(()=>({position:sim.cam.position.toArray(),frames:sim.stats.frames}))
      await page.mouse.move(450,270)
      await page.mouse.down()
      await page.mouse.move(350,300,{steps:4})
      await page.mouse.up()
      await page.mouse.wheel(0,-200)
      await page.waitForFunction(({position,frames})=>sim.cam.position.toArray().some((value,i)=>Math.abs(value-position[i])>5)&&sim.stats.frames>frames,overhead,{timeout:120000})
      await page.keyboard.press('Escape')
      await overview.waitFor({state:'hidden'})
      await page.keyboard.press('Shift+m')
      await page.locator('#places[open]').waitFor()
      assert.deepEqual(errors,[])
      console.log('Game flight stayed visible through handoff to full scene')
    }finally{
      city.resolve()
      await page.close()
    }
    const survey=Promise.withResolvers(),blocked=new Set()
    const waiting=await openGame(browser,{...player,base:server.game,query:'mobile=0',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:390,height:844},hasTouch:true,setup:async p=>{
        // The portrait flight must still show motion if both detail downloads fail.
        await p.route('**/arrival-{river,avenue}-*.webp',route=>{
          blocked.add(route.request().url())
          return route.fulfill({status:503,body:''})
        })
        await p.route('**/city-*.bin',async route=>{
          await survey.promise
          await route.continue()
        })
      }})
    try{
      const p=waiting.page
      await p.waitForFunction(()=>document.querySelector("#loading canvas")?.style.opacity==="1")
      await p.locator('#loading iframe').waitFor({state:'detached'})
      assert.equal(blocked.size,2)
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      assert.equal(await p.locator('.loadTrack').innerText(),'Завантаження…')
      await p.mouse.click(175,350)
      await p.touchscreen.tap(175,350)
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      assert.deepEqual(waiting.errors,[])
    }finally{
      survey.resolve()
      await waiting.page.close()
    }
    for(const opts of [{query:'menu'},{query:'',hash:'april'},{query:'qa'},{query:'',reducedMotion:'reduce'}]){
      // Keep the loading label mounted until the fallback has been sampled.
      const pending=Promise.withResolvers()
      const {page}=await openGame(browser,{...player,...opts,base:server.game,frames:false,waitUntil:'domcontentloaded',
        setup:async p=>{if(opts.reducedMotion)await p.route('**/city-*.bin',()=>pending.promise)}})
      if(opts.reducedMotion)assert.equal(await page.locator('.loadTrack').innerText(),'Завантаження…')
      assert.equal(await page.evaluate(()=>!!window.zpArrival),false)
      assert.equal(await page.locator('#loading canvas').count(),0)
      await page.close()
      pending.resolve()
    }
  })
}finally{await server.stop()}
