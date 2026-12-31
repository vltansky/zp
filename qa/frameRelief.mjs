// Non-?qa FrameBudget & relief browser regression check.
// Exercises src/frameBudget.ts, src/sceneCull.ts, src/optics.ts, and src/main.ts
// under real production startup (benchmark=qa exposes window.sim without enabling ?qa).
//   node qa/frameRelief.mjs [--out dir] [--url url]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {withBrowser,openGame,rendererInfo,visitor} from './harness.mjs'
import {serverFor} from './servers.mjs'

const root=resolve(import.meta.dirname,'..')
const {values:opt,positionals}=parseArgs({
  allowPositionals:true,
  options:{
    out:{type:'string'},
    url:{type:'string'},
  },
})
const outDir=opt.out??positionals[0]??join(root,'dist/qa/frame-relief')

function summarize(frames){
  const valid=frames.filter(f=>f.dt>0)
  const dts=valid.map(f=>f.dt).sort((a,b)=>a-b)
  const cbs=valid.map(f=>f.cb).sort((a,b)=>a-b)
  const pct=(a,p)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:0
  const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0
  const sized=valid.filter(f=>f.w>0&&f.h>0)
  const fmtRes=f=>f?`${f.w}x${f.h}`:'0x0'
  const first=sized[0],last=sized.at(-1)
  let canvasShrunk=false
  if(first){
    for(const f of sized)if(f.w<first.w||f.h<first.h){canvasShrunk=true;break}
  }
  const steps=valid.map(f=>f.step)
  const reliefs=valid.map(f=>f.relief)
  const scales=valid.map(f=>f.scale)
  return {
    frames:valid.length,
    fps:valid.length?+(1000/(avg(dts)||1)).toFixed(1):0,
    low1Pct:valid.length?+(1000/(pct(dts,.99)||1)).toFixed(1):0,
    dtP50:pct(dts,.5),
    dtP95:pct(dts,.95),
    dtP99:pct(dts,.99),
    cbP50:pct(cbs,.5),
    cbP95:pct(cbs,.95),
    startStep:steps[0]??0,
    endStep:steps.at(-1)??0,
    maxStep:steps.length?Math.max(...steps):0,
    startRelief:reliefs[0]??0,
    endRelief:reliefs.at(-1)??0,
    maxRelief:reliefs.length?Math.max(...reliefs):0,
    minScale:scales.length?+Math.min(...scales).toFixed(3):1,
    endScale:scales.length?+(scales.at(-1)??1).toFixed(3):1,
    reducedFrames:valid.filter(f=>f.reduced).length,
    resStart:fmtRes(first),
    resEnd:fmtRes(last),
    canvasShrunk,
  }
}

const server=await serverFor(opt.url,'preview')
try{
  await withBrowser(async browser=>{
    let cdp
    const {page,errors}=await openGame(browser,{
      ...visitor,
      base:server.game,
      query:'benchmark=qa',
      frames:false,
      waitUntil:'domcontentloaded',
      console:true,
      viewport:{width:1280,height:800},
      deviceScaleFactor:2,
      init:[
        visitor.init,
        ()=>{
          // Returning player skips the first-visit setup modal so driving starts cleanly.
          try{if(window===top)localStorage.setItem('zp-played','1')}catch{}
          window.__relief={frames:[],on:false}
          const origRAF=window.requestAnimationFrame.bind(window)
          let last=0
          window.requestAnimationFrame=cb=>origRAF(t=>{
            const a=performance.now()
            try{cb(t)}finally{
              const b=performance.now()
              if(window.__relief.on){
                const dt=last?a-last:0
                const c=document.getElementById('game')
                const budget=window.sim?.budget
                const steps=budget?.steps??[0,0]
                window.__relief.frames.push({
                  dt:+dt.toFixed(1),
                  cb:+(b-a).toFixed(1),
                  w:c?c.width:0,
                  h:c?c.height:0,
                  step:steps[0],
                  relief:steps[1],
                  scale:budget?.scale??1,
                  reduced:Boolean(budget?.reduced),
                })
              }
              last=a
            }
          })
        },
      ],
      setup:async page=>{
        cdp=await page.context().newCDPSession(page)
      },
    })

    try{
      // 1. Wait for clean non-?qa reveal without touching ?qa shortcuts.
      await page.waitForFunction(()=>{
        const el=document.getElementById('loading')
        return !el||el.style.display==='none'||el.hidden
      },undefined,{timeout:120_000})
      await page.waitForFunction(()=>window.sim?.stats.frames>=2,undefined,{timeout:60_000})
      // The car picker opens after the opening zoom and pauses the game. A paused
      // game never samples its budget, so nothing below would be measured.
      const setup=page.locator('#arrivalSetup[open]')
      await setup.waitFor({timeout:30_000})
      await setup.locator('.next').click()
      await setup.waitFor({state:'detached'})
      const playing=()=>page.evaluate(()=>!window.sim.ui.paused&&!document.querySelector('dialog[open]'))
      await page.waitForFunction(()=>!window.sim.ui.paused)
      const gpu=await rendererInfo(page)

      // Phase 1: Post-reveal idle — startup frames must not immediately poison FrameBudget.
      await page.evaluate(()=>{window.__relief.frames=[];window.__relief.on=true})
      await page.waitForTimeout(2500)
      await page.evaluate(()=>{window.__relief.on=false})
      const idle=summarize(await page.evaluate(()=>window.__relief.frames))

      // Phase 2: 6x CDP CPU throttle while holding KeyW (driving).
      // Escalate once to 12x if a very fast host still stays above the 29 ms FrameBudget trigger.
      let throttleRate=6
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttleRate})
      await page.evaluate(()=>{window.__relief.frames=[];window.__relief.on=true})
      await page.keyboard.down('KeyW')
      await page.waitForTimeout(5500)
      const mid=summarize(await page.evaluate(()=>window.__relief.frames))
      if(!gpu.software&&mid.maxStep===0&&mid.maxRelief===0){
        throttleRate=12
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:throttleRate})
        await page.waitForTimeout(3500)
      }
      await page.keyboard.up('KeyW')
      await page.evaluate(()=>{window.__relief.on=false})
      assert.ok(await playing(),'the game paused itself during the throttled drive')
      const throttled=summarize(await page.evaluate(()=>window.__relief.frames))

      // Phase 3: Lift CPU throttling and stop driving — verify smooth FPS recovery.
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})
      await page.keyboard.down('Space')
      await page.waitForTimeout(1000)
      await page.keyboard.up('Space')
      // Low resolution also gives a high frame rate. Quality itself must return,
      // and failed tries lengthen its waits, so poll instead of guessing.
      const recoveryStart=Date.now()
      const restored=gpu.software===false&&await page.waitForFunction(()=>{
        const b=window.sim.budget
        return !b.reduced&&b.steps[0]===0&&b.steps[1]===0&&b.scale>=1
      },undefined,{timeout:90_000,polling:500}).then(()=>true,()=>false)
      const restoredMs=Date.now()-recoveryStart
      await page.evaluate(()=>{window.__relief.frames=[];window.__relief.on=true})
      await page.waitForTimeout(3000)
      await page.evaluate(()=>{window.__relief.on=false})
      const recovery=summarize(await page.evaluate(()=>window.__relief.frames))

      const report={gpu,throttleRate,idle,throttled,recovery,restored,restoredMs,errors}
      await mkdir(outDir,{recursive:true})
      const outFile=join(outDir,'frame-relief.json')
      await writeFile(outFile,JSON.stringify(report,null,2)+'\n')

      console.log(`Renderer: ${gpu.renderer??'unknown'} (software=${gpu.software})`)
      console.log(`Idle      : FPS=${idle.fps} dtP50=${idle.dtP50}ms | step=0->${idle.endStep} (max=${idle.maxStep}) relief=0->${idle.endRelief} (max=${idle.maxRelief}) | res=${idle.resStart}->${idle.resEnd} shrunk=${idle.canvasShrunk}`)
      console.log(`Throttled : FPS=${throttled.fps} dtP50=${throttled.dtP50}ms (${throttleRate}x CPU + KeyW) | step=${throttled.startStep}->${throttled.endStep} (max=${throttled.maxStep}) relief=${throttled.startRelief}->${throttled.endRelief} (max=${throttled.maxRelief}) scaleMin=${throttled.minScale} | frames=${throttled.frames}`)
      console.log(`Recovery  : FPS=${recovery.fps} dtP50=${recovery.dtP50}ms | step=${recovery.startStep}->${recovery.endStep} relief=${recovery.startRelief}->${recovery.endRelief} scale=${recovery.endScale} | frames=${recovery.frames} restored=${restored} after ${restoredMs}ms`)
      console.log(`Saved report to ${outFile}`)

      assert.deepEqual(errors,[],'no page/console errors during non-?qa frame relief check')
      assert.ok(idle.frames>=5,`expected idle frames to advance, got ${idle.frames}`)
      assert.ok(throttled.frames>=5,`expected throttled driving frames to advance, got ${throttled.frames}`)
      assert.ok(recovery.frames>=10,`expected recovery frames to advance, got ${recovery.frames}`)

      if(gpu.software===false){
        // Startup frames must not poison FrameBudget or downscale the canvas during idle.
        assert.equal(idle.maxStep,0,`startup poisoned FrameBudget step=${idle.maxStep} during idle`)
        assert.equal(idle.maxRelief,0,`startup poisoned FrameBudget relief=${idle.maxRelief} during idle`)
        assert.equal(idle.reducedFrames,0,`FrameBudget entered reduced mode during idle (${idle.reducedFrames} frames)`)
        assert.equal(idle.canvasShrunk,false,`canvas unexpectedly downscaled during idle (${idle.resStart}->${idle.resEnd})`)
        // Under CPU throttling while driving, FrameBudget must react when frame time crosses budget.
        assert.ok(throttled.maxStep>0||throttled.maxRelief>0,
          `FrameBudget failed to react under ${throttleRate}x CPU throttle (fps=${throttled.fps}, dtP50=${throttled.dtP50}ms)`)
        // After lifting throttling and stopping, FPS must recover smoothly.
        assert.ok(restored,`quality did not return within ${restoredMs}ms: step=${recovery.endStep} relief=${recovery.endRelief} scale=${recovery.endScale}`)
        assert.ok(recovery.fps>=45,`FPS failed to recover after lifting throttle: ${recovery.fps} < 45`)
      }else if(gpu.software===undefined||gpu.software===null)throw new Error('unknown renderer: cannot judge FrameBudget')
      else console.log('SKIPPED budget assertions: software renderer')
    }finally{
      await cdp?.send('Emulation.setCPUThrottlingRate',{rate:1}).catch(()=>{})
      await page.close()
    }
  },{throttle:true})
}finally{
  await server.stop?.()
}
