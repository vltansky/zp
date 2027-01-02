// What the first player of every kind costs a phone. The shaders of a walker or
// a car nobody has drawn yet must link a few at a time, not in one frame, and the
// player must stay visible as a stand-in meanwhile.
//   node qa/peerArrival.mjs [out-dir]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {openGame,passLobby,settle,visitor,withBrowser} from './harness.mjs'
import {devServer} from './servers.mjs'
import {fakeRelay} from './fakeRelay.mjs'

// Materials with a front and a back pass link two shaders, and the first
// shadow of a skinned body two more.
const burst=4
const dir=process.argv[2]??'dist/peer-arrival'
await mkdir(dir,{recursive:true})
const server=await devServer()
try{
  await withBrowser(async browser=>{
    // `?qa` skips the loading of a phone, which compiles the street's shaders. The
    // plain entry keeps that, and `noqa` still exposes `sim`.
    const {page,errors}=await openGame(browser,{noRaster:'runner',base:server.url,query:'noqa&multiplayer=local&mobile=1',
      viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,userAgent:visitor.userAgent,
      init:[visitor.init,()=>localStorage.setItem('zp-played','1'),fakeRelay],frames:false,timeout:400_000})
    // Vite dev server may reload once after cold dependency optimization right as
    // the lobby closes; re-pass the lobby if that reload brings it back.
    const bootDeadline=Date.now()+400_000
    while(Date.now()<bootDeadline){
      if(await page.locator('#lobby .open .go').isVisible().catch(()=>false)){
        await passLobby(page).catch(()=>{})
      }
      const ready=await page.evaluate(()=>window.sim?.stats.frames>2&&!document.querySelector('body>#loading')).catch(()=>false)
      if(ready)break
      await page.waitForTimeout(500)
    }
    assert.ok(await page.evaluate(()=>window.sim?.stats.frames>2&&!document.querySelector('body>#loading')),'game did not leave loading screen after lobby')
    await settle(page,{timeout:400_000})
    await page.evaluate(()=>document.querySelector('#arrivalSetup[open]')?.close())
    await page.waitForFunction(()=>!document.querySelector('dialog[open]')&&!sim.ui?.paused)
    // On CPU-only Linux runners `lifeTurn()` postpones street traffic/pedestrian
    // shader compilation (`buildInTurn`) past reveal; wait until `cityLife()` finishes
    // (plus two frames for its `.finally(() => { othersDrawn = true })`) so those
    // street shaders are not blamed on the first peer.
    await page.waitForFunction(()=>!!sim.fleet&&!!sim.walker,undefined,{timeout:400_000})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    await page.evaluate(software=>{
      // On GPU-less runners ~5 fps drives FrameBudget to relief=3, which sets
      // peerLimit=0 (`src/adaptiveLoad.ts`) and prevents any full peer body from ever spawning.
      if(software&&sim.budget){sim.budget.reset();sim.budget.sample=()=>false}
      let root=sim.car
      while(root.parent)root=root.parent
      window.__peers=()=>root.getObjectByName('Other players').children.filter(o=>o.visible).length
      window.__c={links:0,bytes:0}
      const gl=sim.renderer.getContext(),wrap=(n,f)=>{const d=gl[n];gl[n]=function(...a){f(a);return d.apply(this,a)}}
      const size=o=>typeof o==='number'?o:o?.byteLength??(o?.width??0)*(o?.height??0)*4
      wrap('linkProgram',()=>__c.links++)
      wrap('bufferData',a=>{__c.bytes+=size(a[1])})
      for(const n of ['texImage2D','texSubImage2D','texSubImage3D'])wrap(n,a=>{__c.bytes+=size(a.at(-1))})
    },process.platform==='linux')
    const quietTarget=process.platform==='linux'?30:120
    const stepBudgetMs=process.platform==='linux'?120_000:60_000
    const step=(label,n,pose)=>page.evaluate(async([label,n,pose,module,quietTarget,stepBudgetMs])=>{
      const {standIns}=await import(module)
      const programs=sim.renderer.info.programs.length,started=performance.now()
      const out={label,links:0,burst:0,MB:0,fullAfter:0,hidden:0}
      let links=__c.links,last=sim.stats.frames,frames=0,after=0
      const bytes=__c.bytes
      // Keep sending the pose until the body has been drawn in full for a while and
      // links nothing more. A ghost is drawn solid while its faded shaders compile,
      // and the next step would be blamed for them.
      while(after<quietTarget&&performance.now()-started<stepBudgetMs){
        __crowd(n,pose)
        await new Promise(requestAnimationFrame)
        if(sim.stats.frames===last)continue
        last=sim.stats.frames;frames++
        const now=__c.links-links;links=__c.links
        out.links+=now;out.burst=Math.max(out.burst,now)
        const full=__peers()
        if(frames>5&&full+standIns.cars.length+standIns.walkers.length<n)out.hidden++
        if(full>=Math.min(n,4)){out.fullAfter||=Math.round(performance.now()-started);after=now?0:after+1}
      }
      return {...out,MB:+((__c.bytes-bytes)/2**20).toFixed(1),programs:sim.renderer.info.programs.length-programs}
    },[label,n,pose,'/zp/src/peerCrowd.ts',quietTarget,stepBudgetMs])
    const rows=[]
    const note=async(...args)=>{const row=await step(...args);rows.push(row);console.log(JSON.stringify(row))}
    await note('nobody',0)
    await note('walker',1,{model:-1,jump:true})
    for(let m=0;m<7;m++)await note('car '+m,1,{model:m,jump:true})
    await note('painted car',1,{model:0,coat:8,jump:true})
    await note('ghost car',1,{model:0,ghost:true,jump:true})
    await note('fourteen',14)
    await note('walker again',1,{model:-1,jump:true})
    await writeFile(dir+'/arrival.json',JSON.stringify(rows,null,1))
    assert.deepEqual(errors,[])
    for(const r of rows.slice(1)){
      assert.ok(r.fullAfter,`${r.label} never got a full body`)
      assert.equal(r.hidden,0,`${r.label} was not drawn for ${r.hidden} frames`)
      assert.ok(r.burst<=burst,`${r.label} linked ${r.burst} shaders in one frame`)
    }
    assert.equal(rows.at(-1).links,0,'a known walker links nothing')
  },process.platform==='darwin'?{args:['--use-angle=metal','--ignore-gpu-blocklist']}:undefined)
}finally{await server.stop()}
