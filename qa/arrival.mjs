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
      // Keep the desktop aspect ratio while reducing work for software WebGL.
      viewport:{width:600,height:360},setup:async p=>{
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
      const firstAerialFrame=await page.evaluate(()=>performance.now())
      assert.equal(await page.locator('#loading iframe').count(),0)
      assert.equal(await page.locator('#cityMenu[open]').count(),0)
      const loading=page.locator('#loading .loadTrack')
      assert.equal(await loading.locator('strong').innerText(),'Завантаження…')
      const percentage=loading.locator('span')
      assert.ok(await percentage.isVisible())
      await page.waitForFunction(()=>/^[1-9]\d?%$/.test(document.querySelector('#loading .loadTrack span')?.textContent))
      const {x,y,width,height}=await loading.boundingBox()
      assert.ok(Math.abs(x+width/2-300)<1&&Math.abs(y+height/2-180)<1,'loading label is centered')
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
      assert.ok(await page.evaluate(start=>performance.now()-start>11000,firstAerialFrame),'the flyover stays slow while the city download is blocked')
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
      console.log('First playable city frame completed the loading flyover')
      await page.keyboard.down('w')
      await page.waitForFunction(()=>Number(document.querySelector('#kmh')?.textContent)>1)
      await page.keyboard.up('w')
      assert.ok(requests.some(url=>/groundWorker-.*js$/.test(url)))
      await page.evaluate(()=>{
        const map=sim.ui.overlook.dialog
        const pose=()=>[...sim.cam.position.toArray(),...sim.cam.quaternion.toArray(),sim.cam.fov]
        window.mapFlight={poses:[]}
        window.addEventListener('keydown',()=>{
          window.mapFlight.street=pose()
          window.mapFlight.quality=sim.sky.quality
          window.mapFlight.player=[sim.player.x,sim.player.z]
          function sample(){
            window.mapFlight.poses.push(pose())
            if(map.open)requestAnimationFrame(sample)
          }
          requestAnimationFrame(sample)
        },{capture:true,once:true})
        const close=map.close.bind(map)
        map.close=()=>{
          window.mapFlight.returned=pose()
          window.mapFlight.parked=[sim.player.x,sim.player.z]
          close()
        }
      })
      await page.keyboard.press('m')
      const overview=page.locator('#overlook[open]')
      await overview.waitFor()
      await page.locator('#overlook[open][aria-busy="false"]').waitFor({timeout:240000})
      assert.ok(await page.evaluate(()=>sim.renderer.domElement===document.getElementById('game')&&sim.sky.quality===window.mapFlight.quality))
      assert.equal(await overview.locator('canvas').count(),0,'the map uses the game renderer')
      const overhead=await page.evaluate(()=>({position:sim.cam.position.toArray(),frames:sim.stats.frames}))
      await page.mouse.move(300,180)
      await page.mouse.down()
      await page.mouse.move(233,200,{steps:4})
      await page.mouse.up()
      await page.mouse.wheel(0,-200)
      await page.waitForFunction(({position,frames})=>sim.cam.position.toArray().some((value,i)=>Math.abs(value-position[i])>5)&&sim.stats.frames>frames,overhead,{timeout:120000})
      const returnStart=await page.evaluate(()=>({index:window.mapFlight.poses.length,height:sim.cam.position.y}))
      await page.keyboard.press('Escape')
      await overview.waitFor({state:'hidden',timeout:240000})
      const {poses,street,returned,player:before,parked}=await page.evaluate(()=>window.mapFlight)
      assert.ok(poses.slice(0,returnStart.index).some(p=>
        p[1]>street[1]+10&&p[1]<overhead.position[1]-10&&
        Math.abs(p.slice(3,7).reduce((dot,value,i)=>dot+value*street[i+3],0))<.99999
      ),'map camera rises and tilts through intermediate poses')
      assert.ok(poses.slice(returnStart.index).some(p=>p[1]>street[1]+10&&p[1]<returnStart.height-10),'map camera descends through intermediate poses')
      assert.deepEqual(returned,street,'the map restores the same camera position, rotation and lens')
      assert.deepEqual(parked,before,'the player stays parked until the camera returns')
      // Exercise the two travel targets with the same scene and a second weather preset.
      await page.emulateMedia({reducedMotion:'reduce'})
      await page.evaluate(()=>{
        sim.sky.hour=17
        sim.sky.weather='Overcast'
        sim.sky.set()
      })
      const readyMap=page.locator('#overlook[open][aria-busy="false"]')
      await page.keyboard.press('m')
      await readyMap.waitFor({timeout:120000})
      const pin=overview.locator('button[data-place="april"]')
      assert.ok(await pin.isVisible(),'the starting square has a place hint')
      const start=await page.evaluate(()=>[sim.player.x,sim.player.z])
      await page.mouse.move(380,172)
      const marker=overview.locator('.overlook-spawn')
      await marker.waitFor()
      const landing=await marker.evaluate(el=>{
        const rect=el.getBoundingClientRect()
        return [rect.x,rect.y]
      })
      assert.equal(await marker.getAttribute('data-blocked'),null)
      await page.mouse.click(380,172)
      await marker.waitFor({state:'hidden'})
      assert.ok(Math.hypot(landing[0]-380,landing[1]-172)<100,'the marker previews the nearby landing')
      await overview.waitFor({state:'hidden',timeout:120000})
      assert.ok(await page.evaluate(([x,z])=>sim.player.drive&&sim.player.free(sim.player.x,sim.player.z)
        &&Math.hypot(sim.player.x-x,sim.player.z-z)>10&&sim.sky.weather==='Overcast',start))
      await page.keyboard.press('m')
      await readyMap.waitFor({timeout:120000})
      await pin.click()
      await overview.waitFor({state:'hidden',timeout:120000})
      assert.ok(await page.evaluate(()=>{
        const [x,z]=sim.city.places.find(place=>place.id==='april').p
        return sim.player.drive&&Math.hypot(sim.player.x-x,sim.player.z-z)<30
      }),'clicking a label returns the driver to that place')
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
      assert.equal(await p.locator('#loading .loadTrack strong').innerText(),'Завантаження…')
      assert.ok(await p.locator('#loading .loadTrack span').isVisible())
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
      if(opts.reducedMotion){
        assert.equal(await page.locator('#loading .loadTrack strong').innerText(),'Завантаження…')
        assert.ok(await page.locator('#loading .loadTrack span').isVisible())
      }
      assert.equal(await page.evaluate(()=>!!window.zpArrival),false)
      assert.equal(await page.locator('#loading canvas').count(),0)
      await page.close()
      pending.resolve()
    }
  })
}finally{await server.stop()}
