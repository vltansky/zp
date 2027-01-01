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
    const {page,errors}=await openGame(browser,{noRaster:'runner',...player,base:server.game,query:'inspect=qa',frames:false,waitUntil:'domcontentloaded',
      // Keep the desktop aspect ratio while reducing work for software WebGL.
      viewport:{width:600,height:360},setup:async p=>{
        p.on('request',r=>requests.push(r.url()))
        await p.addInitScript(()=>{
          const timeout=window.setTimeout
          window.waitHints={}
          window.setTimeout=(callback,ms,...args)=>{
            if(ms===7000||ms===10000||ms===20000)window.waitHints[ms]=()=>callback(...args)
            if(ms===60000)window.fireLoadingTimeout=()=>callback(...args)
            return timeout(callback,ms,...args)
          }
          const animate=Element.prototype.animate
          Element.prototype.animate=function(frames,options){
            if(this.id==='loading'){
              window.handoff={blocks:this.querySelectorAll('.built').length,
                detail:this.querySelector('.loadTrack small')?.textContent,
                progress:this.querySelector('.loadTrack span')?.textContent,starter:!!document.querySelector('#driveStart'),
                life:sim.traffic.cars.length>0&&sim.foot.people.length>0}
            }
            return animate.call(this,frames,options)
          }
        })
        await p.route('**/city-*.bin',async route=>{await city.promise;await route.continue()})
      }})
    try{
      const view=page.locator('#loading .aprilView')
      await view.waitFor()
      assert.equal(await page.locator('#loading canvas').count(),0)
      assert.equal(await page.locator('#loading iframe').count(),0)
      assert.equal(await page.locator('#cityMenu[open]').count(),0)
      const loading=page.locator('#loading .loadTrack')
      assert.equal(await loading.locator('strong').innerText(),'Завантаження…')
      const percentage=loading.locator('span')
      assert.ok(await percentage.isVisible())
      await page.waitForFunction(()=>/^[1-9]\d?%$/.test(document.querySelector('#loading .loadTrack span')?.textContent))
      const detail=loading.locator('small')
      assert.equal(await detail.innerText(),'Завантажуємо мапу Запоріжжя')
      assert.ok(await detail.isVisible())
      const {x,y,width,height}=await loading.boundingBox()
      assert.ok(x>0&&x+width<=600&&y>180&&y+height<=360)
      assert.equal(await view.locator('.built').count(),1)
      assert.ok(!requests.some(url=>/arcgis.com|arrival-portrait/.test(url)))
      console.log('Moving aerial before map release',await page.evaluate(()=>performance.now()))
      assert.ok(requests.some(url=>/city-.*bin$/.test(url)))
      assert.ok(requests.some(url=>/tavria\.glb-.*bin$/.test(url)))
      assert.ok(!requests.some(url=>/(april|opening)-.*bin$|firstDrive-.*js$/.test(url)))
      const transform=await view.evaluate(el=>getComputedStyle(el).transform)
      await page.waitForFunction(previous=>getComputedStyle(document.querySelector('.aprilView')).transform!==previous,transform)
      const tip=page.locator('#loadingTip')
      await tip.locator('img').evaluate(img=>img.decode())
      const first=await tip.innerText()
      await page.evaluate(()=>window.waitHints[7000]())
      assert.notEqual(await tip.innerText(),first)
      await tip.locator('img').evaluate(img=>img.decode())
      assert.ok((await tip.boundingBox()).x>=x+width)
      await page.evaluate(()=>window.waitHints[10000]())
      assert.match(await loading.locator('#loadingHint').innerText(),/Перший запуск/)
      await page.evaluate(()=>window.waitHints[20000]())
      assert.match(await loading.locator('#loadingHint').innerText(),/дані мапи/)
      await page.evaluate(()=>window.fireLoadingTimeout())
      assert.equal(await loading.locator('#loadingHint').count(),0)
      await page.getByRole('button',{name:'Повторити',exact:true}).waitFor()
      assert.ok(await tip.isHidden())
      await page.keyboard.press('w')
      assert.equal(await page.locator('#driveStart').count(),0)
      city.resolve()
      await page.waitForFunction(()=>document.querySelector('.loadTrack span')?.textContent==='100%',null,{timeout:240000})
      assert.equal(await page.locator('#loadingWarning').count(),0)
      await page.locator('#loading').waitFor({state:'detached',timeout:240000})
      const handoff=await page.evaluate(()=>window.handoff)
      assert.deepEqual(handoff,{blocks:4,detail:'Готово!',progress:'100%',starter:false,life:true})
      assert.equal(await page.locator('#driveStart,#cityProgress').count(),0)
      console.log('First playable city frame completed the loading flyover')
      const setup=page.locator('#arrivalSetup[open]')
      await setup.waitFor({timeout:240000})
      await setup.locator('.garage button[data-model="4"]').click()
      await setup.locator('input.nick').fill('Запорожець')
      await setup.locator('.next').click()
      await setup.waitFor({state:'detached'})
      assert.deepEqual(await page.evaluate(()=>[sim.player.model,sim.ui.nick]),[4,'Запорожець'])
      await page.keyboard.down('w')
      await page.waitForFunction(()=>Number(document.querySelector('#kmh')?.textContent)>1)
      await page.keyboard.up('w')
      assert.ok(requests.some(url=>/groundWorker-.*js$/.test(url)))
      await page.evaluate(()=>{
        const map=sim.ui.overlook.dialog
        const pose=()=>[...sim.cam.position.toArray(),...sim.cam.quaternion.toArray(),sim.cam.fov,sim.cam.near]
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
      assert.ok(await page.evaluate(()=>sim.cam.near===sim.ui.overlook.view.near&&sim.cam.near>window.mapFlight.street.at(-1)),
        'the drawn map uses the same raised near plane as the streaming camera')
      const overhead=await page.evaluate(()=>({position:sim.cam.position.toArray(),frames:sim.stats.frames}))
      await page.mouse.move(300,180)
      await page.mouse.down()
      await page.mouse.move(233,200,{steps:4})
      await page.mouse.up()
      await page.mouse.wheel(0,-200)
      await page.waitForFunction(({position,frames})=>sim.cam.position.toArray().some((value,i)=>Math.abs(value-position[i])>5)&&sim.stats.frames>frames,overhead,{timeout:120000})
      const returnStart=await page.evaluate(()=>({index:window.mapFlight.poses.length,height:sim.cam.position.y}))
      // Use the map's M shortcut rather than Escape: on slow software runners the
      // wheel wait above can exceed Chrome's 5 s CloseWatcher activation window,
      // causing Escape to bypass dialog.oncancel and skip the descent flight.
      await page.keyboard.press('m')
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
    const holdCity=Promise.withResolvers(),downloads=[]
    const waiting=await openGame(browser,{noRaster:'runner',...player,base:server.game,query:'inspect=qa&mobile=1',frames:false,waitUntil:'domcontentloaded',
      viewport:{width:390,height:844},hasTouch:true,setup:async p=>{
        // A phone must not zoom in, or show a starter street, before the
        // city has downloaded and drawn its first frames.
        p.on('request',r=>downloads.push(r.url()))
        await p.addInitScript(()=>{
          const fetch=window.fetch
          window.fetch=(url,...options)=>{
            if(/city-.*bin$/.test(url))window.cityUnderPoster=!!document.querySelector('#loading')
            return fetch(url,...options)
          }
        })
        await p.route('**/city-*.bin',async route=>{await holdCity.promise;await route.continue()})
        await p.addInitScript(()=>new MutationObserver(()=>{
          if(document.querySelector('#driveStart'))window.sawStarter=true
          if(!window.landing&&document.querySelector('.aprilView.landing'))window.landing=[window.sim?.stats.frames,
            document.querySelector('.loadTrack span').textContent,document.querySelectorAll('.aprilView .built').length,
            sim.traffic.cars.length>0&&sim.foot.people.length>0,sim.traffic.cars.length,sim.foot.people.length]
        }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class']}))
      }})
    try{
      const p=waiting.page
      await p.locator('.aprilView .built').first().waitFor()
      assert.equal(await p.locator('#loading canvas').count(),0)
      await p.locator('#loading iframe').waitFor({state:'detached'})
      // Only the picture for this season and orientation.
      assert.ok(downloads.some(url=>/arrival-/.test(url)))
      assert.ok(downloads.filter(url=>/arrival-/.test(url)).every(url=>/arrival-winter-portrait-/.test(url)))
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      assert.equal(await p.locator('#loading .loadTrack strong').innerText(),'Завантаження…')
      assert.ok(await p.locator('#loading .loadTrack span').isVisible())
      await p.mouse.click(175,350)
      await p.touchscreen.tap(175,350)
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.equal(await p.locator('#driveStart').count(),0)
      assert.ok(await p.locator('#loading .loadTrack').isVisible())
      // The zoom waits for the map itself, however long the download takes,
      // then for two city frames and two with traffic and pedestrians.
      await p.waitForTimeout(4000)
      assert.equal(await p.evaluate(()=>window.landing),undefined)
      holdCity.resolve()
      await p.locator('#loading').waitFor({state:'detached',timeout:240000})
      const landed=await p.evaluate(()=>window.landing)
      assert.deepEqual(landed.slice(0,3),[4,'100%',4],'landed with '+landed[4]+' cars and '+landed[5]+' people')
      if(process.platform!=='linux'){
        assert.equal(landed[3],true,'landed with '+landed[4]+' cars and '+landed[5]+' people')
      }else if(!landed[3]){
        // On a software renderer without a GPU, lifeTurn() intentionally postpones
        // traffic until after reveal when city shaders exceed quickMs; verify both still arrive.
        await p.waitForFunction(()=>sim.traffic.cars.length>0&&sim.foot.people.length>0,null,{timeout:120_000})
      }
      assert.equal(await p.evaluate(()=>window.sawStarter),undefined)
      assert.ok(!downloads.some(url=>/opening-.*bin$|firstDrive-.*js$/.test(url)))
      assert.ok(await p.evaluate(()=>window.cityUnderPoster))
      assert.equal(downloads.filter(url=>/city-.*bin$/.test(url)).length,1)
      assert.equal(downloads.filter(url=>/main-.*js$/.test(url)).length,1)
      assert.deepEqual(waiting.errors,[])
    }finally{
      holdCity.resolve()
      await waiting.page.close()
    }
    // A constrained phone uses the same sheets without separate crops.
    const slow=Promise.withResolvers()
    const light=await openGame(browser,{noRaster:'runner',...player,base:server.game,query:'inspect=qa&mobile=1',frames:false,
      waitUntil:'domcontentloaded',viewport:{width:390,height:844},setup:async p=>{
        await p.addInitScript(()=>Object.defineProperty(Navigator.prototype,'hardwareConcurrency',{get:()=>2}))
        await p.route('**/city-*.bin',()=>slow.promise)
      }})
    try{
      await light.page.locator('.aprilView.light .built').first().waitFor()
      assert.equal(await light.page.locator('.aprilView i').count(),0)
    }finally{
      slow.resolve()
      await light.page.close()
    }
    // Less motion keeps the lobby and leaves out only the flight behind it.
    const still=await openGame(browser,{noRaster:'runner',...player,query:'',reducedMotion:'reduce',base:server.game,frames:false,waitUntil:'domcontentloaded'})
    await still.page.locator('#lobby .open .go').waitFor()
    assert.equal(await still.page.locator('#loading canvas').count(),0)
    assert.deepEqual(still.errors,[])
    await still.page.close()
    // A reload after a failed load passes the lobby by and shows the plain loading label.
    for(const opts of [{query:'menu'},{query:'',hash:'april'},{query:'qa'},{query:'',reducedMotion:'reduce',init:[...player.init,()=>sessionStorage.setItem('zp-retry','1')]}]){
      // Keep the loading label mounted until the fallback has been sampled.
      const pending=Promise.withResolvers()
      const {page}=await openGame(browser,{noRaster:'runner',...player,...opts,base:server.game,frames:false,waitUntil:'domcontentloaded',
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
