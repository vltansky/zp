import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

const [file,out='dist/timed']=process.argv.slice(2)
await mkdir(out,{recursive:true})
const failures=[]
function check(name,value){
  console.log(name,JSON.stringify(value))
  if(!value)failures.push(name)
}
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,hash:'walk-back',noRaster:'runner',offline:true,viewport:{width:1280,height:800},frames:4,timeout:120000,
    setup:page=>page.setDefaultTimeout(120000)})
  const key=k=>page.keyboard.press(k)
  const frames=n=>page.evaluate(n=>new Promise(done=>{
    function more(){if(--n===0)done();else requestAnimationFrame(more)}
    requestAnimationFrame(more)
  }),n)
  await page.evaluate(()=>{sim.sky.hour=14;sim.sky.weather='Clear';sim.sky.set()})
  // M opens the aerial view. Its hidden places list still accepts DOM
  // clicks, so require the visible picker before enumerating or choosing.
  const openPlaces=async()=>{
    await key('Shift+m')
    assert.ok(await page.locator('#places #list button').first().isVisible(),'places list did not open')
  }
  const choose=async id=>{
    await openPlaces()
    const i=await page.evaluate(id=>sim.city.places.findIndex(p=>p.id===id),id)
    assert.ok(i>=0,id)
    await page.locator('#list button').nth(i).click()
    assert.equal(await page.evaluate(()=>sim.ui.atlas.selection.id),id)
  }
  const start=async id=>{
    await choose(id)
    await page.locator('#timedRoute').click()
    await page.waitForFunction(()=>!sim.ui.paused&&sim.ui.atlas.timed?.elapsed>0)
    await frames(2)
  }
  const clean=()=>page.evaluate(()=>{
    const a=sim.ui.atlas
    return !a.goal&&!a.walk&&!a.timed&&!a.guide
  })
  // Discover the offered choices independently of the test matrix.
  await openPlaces()
  const available=await page.evaluate(()=>{
    const buttons=document.querySelectorAll('#list button')
    return sim.city.places.filter((_,i)=>{
      buttons[i].click()
      return !document.querySelector('#timedRoute').hidden
    }).map(p=>p.id).sort()
  })
  assert.deepEqual(available,['april','damba','home'])
  await key('Escape')
  await page.waitForFunction(()=>!sim.ui.paused)
  for(const id of ['damba','home','april']){
    await start(id)
    const drive=id==='damba'
    check(id+' start',await page.evaluate(d=>{
      const {ui:{atlas:a},player:p}=sim
      return p.drive===d&&a.timed.drive===d&&a.walk.length>2&&a.guide.metres>(d?700:400)
    },drive))
    for(const mode of ['Escape','m','Shift+m','c','p']){
      await key(mode)
      await page.waitForFunction(()=>sim.ui.paused)
      const initial=await page.evaluate(()=>sim.ui.atlas.timed.elapsed)
      await frames(4)
      check(id+' freeze '+mode,await page.evaluate(t=>sim.ui.paused&&sim.ui.atlas.timed?.elapsed===t,initial))
      if(mode==='Escape')await page.locator('#resume').evaluate(b=>b.click())
      else await key(mode==='Shift+m'?'Escape':mode)
      await page.waitForFunction(()=>!sim.ui.paused)
      await frames(2)
      check(id+' resume '+mode,await page.evaluate(t=>sim.ui.atlas.timed?.elapsed>t,initial))
    }
    if(drive){
      // 3 m into the uphill carriageway, 8 m from the downhill finish.
      const state=await page.evaluate(()=>{
        const {ui,player:p,district,world}=sim
        const [a,b]=ui.atlas.goal,x=a+.595*8,z=b-.804*8,yaw=Math.atan2(-.804,.595)
        district.update(x,z,yaw,sim.sky.quality);district.load(Infinity,true)
        Object.assign(p,{x,z,y:world.ground(x,z),yaw,speed:0})
        document.getElementById('toast').hidden=true
        ui.last=0;ui.frame(.01,performance.now())
        const {next,metres}=ui.atlas.guide
        const ahead=(next[0]-x)*Math.sin(yaw)-(next[1]-z)*Math.cos(yaw)
        return {free:p.free(p.x,p.z),running:!!ui.atlas.timed,ahead,metres,toast:document.querySelector('#toast').textContent}
      })
      console.log('opposite',state)
      check('no finish across the median',state.free&&state.running)
      check('arrow points uphill and includes the return drive',state.ahead>0&&state.metres>1500)
      await frames(4)
      await page.screenshot({path:out+'/opposite.png'})
      await start(id)
      const toggle=await page.evaluate(()=>{
        const {player:p,ui}=sim,b=document.getElementById('mode')
        b.click()
        const lost=!p.drive&&!ui.atlas.timed
        b.click()
        return lost&&p.drive&&!ui.atlas.timed
      })
      check('two mode changes in one frame cancel',toggle)
      await start(id)
      const blocked=await page.evaluate(()=>{
        const {player:p,ui}=sim,obstacle=p.obstacle,run=ui.atlas.timed
        p.obstacle=()=>true
        try{document.getElementById('recover').click()}finally{p.obstacle=obstacle}
        return run===ui.atlas.timed
      })
      check('failed recovery preserves the attempt',blocked)
      await key('x')
      check('recovery cancels',await clean())
    }else if(id==='april'){
      await key('y')
      check('boarding cancels',await page.evaluate(()=>!!sim.player.trip)&&await clean())
      if(await page.evaluate(()=>!!sim.player.trip))await key('e')
      check('boarding return',await page.evaluate(()=>!sim.player.trip)&&await clean())
    }else{
      await key('y')
      check('missed boarding preserves the walk',await page.evaluate(()=>!sim.player.trip&&!!sim.ui.atlas.timed))
    }
    await start(id)
    await choose(id==='april'?'home':'april')
    await page.locator('#go').click()
    await page.waitForFunction(()=>!sim.ui.paused)
    check(id+' jump cancels',await clean())
    await start(id)
    // Two finishes with complementary best splits. Retry through the card,
    // including on a narrow screen. Leave the old full-route record intact.
    if(id==='home'){
      await page.setViewportSize({width:360,height:740})
      for(const second of [false,true]){
        const result=await page.evaluate(second=>{
          const {ui,player:p}=sim,a=ui.atlas,[x,z]=a.goal,sx=p.x,sz=p.z
          const messages=[]
          for(const [fraction,t] of [[.36,second?18:20],[.71,42],[1,72]]){
            const X=sx+(x-sx)*fraction,Z=sz+(z-sz)*fraction
            Object.assign(p,{x:X,z:Z,y:sim.world.ground(X,Z),speed:0})
            a.timed.elapsed=t
            ui.last=0;ui.frame(.01,performance.now())
            messages.push(document.querySelector('#toast').textContent)
          }
          const card=document.querySelector('.routeResult')
          return {messages,rows:card?.querySelectorAll('tbody tr').length,
            fits:card&&card.scrollWidth<=card.clientWidth+1,
            best:JSON.parse(localStorage.getItem('zp-sectors-v1-home'))}
        },second)
        console.log(result)
        check('sector gates',result.messages[0].startsWith('Ділянка 1/3')&&result.messages[1].startsWith('Ділянка 2/3'))
        check('sector card',result.fits&&result.rows===3&&result.best?.length===3)
        if(second)check('combined best',result.best[0]<1900&&result.best[1]<2300&&result.messages[2].includes('−'))
        if(second)await key('y')
        else await page.locator('.routeResult button').click()
        await page.waitForFunction(()=>sim.ui.atlas.timed?.route==='home'&&sim.ui.atlas.timed.elapsed>0)
      }
      await page.setViewportSize({width:1280,height:800})
    }
    // Inject a fixed finish pose between two HUD refreshes, then pause. The
    // running frame must settle exactly once before the next modal opens.
    const result=await page.evaluate(()=>{
      const {ui,player:p}=sim,a=ui.atlas
      const toast=document.querySelector('#toast')
      toast.textContent=''
      const now=performance.now()
      a.timed.elapsed=59.98
      const [x,z]=a.goal
      Object.assign(p,{x,z,y:sim.world.ground(x,z),speed:0})
      ui.last=now
      ui.frame(.05,now+50)
      const finished=!a.timed&&toast.textContent.startsWith('Фініш · 0:59 · ')
      document.getElementById('radar').click()
      const message=toast.textContent
      ui.frame(.1,now+200)
      const stable=ui.paused&&document.getElementById('places').open&&message===toast.textContent
      document.getElementById('places').close()
      return {finished,stable}
    })
    check(id+' precise finish',result.finished)
    check(id+' no paused finish',result.stable)
    await page.waitForFunction(()=>!sim.ui.paused)
    await frames(2)
    check(id+' clean arrival',await clean())
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failures,[])
})
