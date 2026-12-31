import assert from 'node:assert/strict'
import {withBrowser,watchErrors,shot,visitor} from './harness.mjs'
import {serverFor} from './servers.mjs'

// A phone whose driver builds shaders slowly: `node qa/slowShaders.mjs [url] [dir] [--ms=600] [--measure]`.
// Every program becomes ready only after a turn on two imaginary compiler
// threads, and asking for its result earlier blocks, as on a real driver.
// The city must open anyway. Without ?qa, which waits for complete pictures.
const args=process.argv.slice(2),[url,dir]=args.filter(a=>!a.startsWith('--'))
const ms=Number(args.find(a=>a.startsWith('--ms='))?.slice(5)??600)
const server=await serverFor(url,'preview')

function slowDriver(cost){
  const proto=WebGL2RenderingContext.prototype,{linkProgram,getProgramParameter}=proto
  const threads=[0,0],ready=new WeakMap(),completion=0x91B1
  const log=window.slowShaders={programs:0,done:0,stages:{}}
  proto.linkProgram=function(program){
    const i=threads[0]<=threads[1]?0:1
    threads[i]=Math.max(performance.now(),threads[i])+cost
    ready.set(program,threads[i])
    log.programs++;log.done=Math.max(...threads)
    return linkProgram.call(this,program)
  }
  proto.getProgramParameter=function(program,name){
    const at=ready.get(program)??0
    if(name===completion)return performance.now()>=at&&getProgramParameter.call(this,program,name)
    while(performance.now()<at){/* The real call blocks the page as well. */}
    return getProgramParameter.call(this,program,name)
  }
  setInterval(()=>{
    const cover=document.getElementById('loading')
    const stage=!cover||cover.hidden||cover.style.display==='none'?'open':document.querySelector('.loadTrack span')?.textContent
    if(stage)log.stages[stage]??=Math.round(performance.now())
  },30)
}

try{
  await withBrowser(async browser=>{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:visitor.userAgent})
    const errors=watchErrors(page)
    await page.addInitScript(visitor.init)
    await page.addInitScript(slowDriver,ms)
    await page.goto(server.game,{waitUntil:'domcontentloaded'})
    await page.waitForTimeout(600)
    await page.touchscreen.tap(195,422)
    await page.waitForFunction(()=>window.slowShaders.stages.open,undefined,{timeout:240_000})
    await shot(page,dir,'open')
    const {stages,programs}=await page.evaluate(()=>window.slowShaders)
    const wait=(stages.open-stages['92%'])/1000
    console.log(`first frames to open city: ${wait.toFixed(1)} s, ${programs} programs of ${ms} ms`,stages)
    if(args.includes('--measure'))return
    // 12 s for the city, 4 s for cars and people, the landing and slack.
    assert.ok(wait<25,`the city opened only ${wait.toFixed(1)} s after its first frame`)
    await page.waitForFunction(()=>performance.now()>window.slowShaders.done+1000,undefined,{timeout:240_000})
    await shot(page,dir,'complete')
    assert.deepEqual(errors,[])
  },{headless:false})
}finally{await server.stop?.()}
