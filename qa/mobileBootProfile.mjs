// Repeatable mobile cold-boot & driving profiler (iPhone 390x844 dpr=3, 4x CPU,
// optional 4G network throttle and V8 CPU sampling).
//   node qa/mobileBootProfile.mjs [--throttle] [--cpu] [--drive 12] [--out dir] [--strict]
//   Strict gate overrides: [--min-fps 30] [--max-cb-p50 32] [--max-heap-mb 480] [--max-resize-warnings 1]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {launch,passLobby} from './harness.mjs'
import {serverFor} from './servers.mjs'

const root=resolve(import.meta.dirname,'..')
const {values:opt}=parseArgs({options:{
  throttle:{type:'boolean',default:false},
  cpu:{type:'boolean',default:false},
  strict:{type:'boolean',default:false},
  drive:{type:'string',default:'12'},
  'min-fps':{type:'string',default:'30'},
  'max-cb-p50':{type:'string',default:'32'},
  'max-heap-mb':{type:'string',default:'480'},
  'max-resize-warnings':{type:'string',default:'1'},
  out:{type:'string',default:join(root,'dist/qa/mobile-boot')},
  url:{type:'string'},
}})
const num=(raw,fallback)=>{const n=Number(raw);return raw!==undefined&&Number.isFinite(n)?n:fallback}
const driveSec=Math.max(0,num(opt.drive,12))
const limits={
  minFps:num(opt['min-fps'],30),
  maxCbP50:num(opt['max-cb-p50'],32),
  maxHeapMB:num(opt['max-heap-mb'],480),
  maxResizeWarnings:num(opt['max-resize-warnings'],1),
}

function summarizeProfile(profile){
  const nodes=new Map(profile.nodes.map(n=>[n.id,n]))
  const self=new Map()
  let total=0
  for(let i=0;i<(profile.samples||[]).length;i++){
    const dt=(profile.timeDeltas?.[i]||0)/1000
    total+=dt
    const n=nodes.get(profile.samples[i])
    const fn=n.callFrame.functionName||'(anon)'
    const file=(n.callFrame.url||'native').split('/').pop()
    const key=`${fn} @ ${file}:${n.callFrame.lineNumber}`
    self.set(key,(self.get(key)||0)+dt)
  }
  return {
    totalMs:Math.round(total),
    top:[...self.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([fn,ms])=>({
      fn,ms:Math.round(ms),pct:+(100*ms/(total||1)).toFixed(1)
    }))
  }
}

const server=await serverFor(opt.url,'preview')
const url=opt.url||server.game
const browser=await launch({headless:false,args:['--enable-precise-memory-info','--autoplay-policy=no-user-gesture-required']})

const errors=[],resizeWarnings=[],reqs=[]
try{
  const context=await browser.newContext({
    viewport:{width:390,height:844},
    deviceScaleFactor:3,
    isMobile:true,
    hasTouch:true,
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  })
  const page=await context.newPage()
  const cdp=await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
  if(opt.throttle){
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions',{
      offline:false,latency:80,downloadThroughput:12*1024*1024/8,uploadThroughput:3*1024*1024/8,
    })
  }
  if(opt.cpu){
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.setSamplingInterval',{interval:500})
  }

  page.on('pageerror',e=>errors.push('pageerror: '+e.message))
  page.on('console',m=>{
    const text=m.text()
    if(/Texture has been resized|Image in DataTexture is too big/.test(text))resizeWarnings.push(text)
    if(m.type()==='error')errors.push('error: '+text)
  })
  const reqStart=new Map()
  let t0=Date.now()
  page.on('request',r=>reqStart.set(r,Date.now()))
  page.on('response',r=>{
    const s=reqStart.get(r)||Date.now()
    const name=r.url().split('/').pop()||r.url()
    const kb=Math.round(Number(r.headers()['content-length']||0)/1024)
    reqs.push({url:name,status:r.status(),ms:Date.now()-s,kb,t:Date.now()-t0})
  })

  await page.addInitScript(()=>{
    window.__mob={frames:[],on:false}
    const origRAF=window.requestAnimationFrame.bind(window)
    let last=0
    window.requestAnimationFrame=cb=>origRAF(t=>{
      const a=performance.now()
      try{cb(t)}finally{
        const b=performance.now()
        if(window.__mob.on){
          const dt=last?a-last:0
          const c=document.getElementById('game')
          window.__mob.frames.push({dt:+dt.toFixed(1),cb:+(b-a).toFixed(1),w:c?c.width:0,h:c?c.height:0})
        }
        last=a
      }
    })
  })

  if(opt.cpu)await cdp.send('Profiler.start')
  t0=Date.now()
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000})
  await passLobby(page).catch(async()=>{
    await page.waitForTimeout(600)
    await page.touchscreen.tap(195,422).catch(()=>{})
    await page.mouse.click(195,422).catch(()=>{})
  })
  await page.waitForFunction(()=>!document.getElementById('loading')||document.getElementById('loading').style.display==='none'||document.getElementById('loading').hidden,undefined,{timeout:90000})
  const bootMs=Date.now()-t0
  const bootProfile=opt.cpu?summarizeProfile((await cdp.send('Profiler.stop')).profile):undefined
  // groundQueue.activate() fires right at 100% reveal while #loading fades out (~300ms);
  // verify groundWorker was not requested earlier during city.bin / World.build boot.
  const bootReqs=reqs.filter(r=>r.t<=bootMs)
  const workerBeforeReveal=bootReqs.some(r=>/groundWorker-.*\.js$/.test(r.url)&&r.t<bootMs-1000)
  const bootHeapMB=await page.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):0)

  let driveStats,driveProfile
  if(driveSec>0){
    await page.waitForTimeout(2000)
    if(opt.cpu)await cdp.send('Profiler.start')
    await page.evaluate(()=>{window.__mob.frames=[];window.__mob.on=true})
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(driveSec*1000)
    await page.keyboard.up('KeyW')
    await page.evaluate(()=>{window.__mob.on=false})
    if(opt.cpu)driveProfile=summarizeProfile((await cdp.send('Profiler.stop')).profile)
    const frames=await page.evaluate(()=>window.__mob.frames.filter(f=>f.dt>0))
    const dts=frames.map(f=>f.dt).sort((a,b)=>a-b)
    const cbs=frames.map(f=>f.cb).sort((a,b)=>a-b)
    const pct=(a,p)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:0
    const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0
    const sized=frames.filter(f=>f.w>0&&f.h>0)
    const fmtRes=f=>f?`${f.w}x${f.h}`:'0x0'
    let resChanges=0
    for(let i=1;i<sized.length;i++)if(sized[i].w!==sized[i-1].w||sized[i].h!==sized[i-1].h)resChanges++
    driveStats={
      frames:frames.length,
      fps:frames.length?+(1000/(avg(dts)||1)).toFixed(1):0,
      low1Pct:frames.length?+(1000/(pct(dts,.99)||1)).toFixed(1):0,
      dtP50:pct(dts,.5),dtP95:pct(dts,.95),dtP99:pct(dts,.99),dtMax:pct(dts,1),
      cbP50:pct(cbs,.5),cbP99:pct(cbs,.99),
      resStart:fmtRes(sized[0]),
      resEnd:fmtRes(sized.at(-1)),
      resChanges,
      over33:frames.filter(f=>f.dt>33).length,
      over50:frames.filter(f=>f.dt>50).length,
      over100:frames.filter(f=>f.dt>100).length,
    }
  }

  const gates=[
    {name:'errors',ok:errors.length===0,actual:errors.length,limit:'=== 0'},
    {name:'workerBeforeReveal',ok:workerBeforeReveal===false,actual:workerBeforeReveal,limit:'=== false'},
    {name:'resizeWarnings',ok:resizeWarnings.length<=limits.maxResizeWarnings,actual:resizeWarnings.length,limit:`<= ${limits.maxResizeWarnings}`},
    {name:'bootHeapMB',ok:bootHeapMB<=limits.maxHeapMB,actual:bootHeapMB,limit:`<= ${limits.maxHeapMB}MB`},
    ...(driveSec>0?[
      {name:'driveFrames',ok:(driveStats?.frames??0)>=10,actual:driveStats?.frames??0,limit:'>= 10'},
      {name:'driveFps',ok:(driveStats?.fps??0)>=limits.minFps,actual:driveStats?.fps??0,limit:`>= ${limits.minFps}`},
      {name:'driveCbP50',ok:(driveStats?.cbP50??Infinity)<=limits.maxCbP50,actual:driveStats?.cbP50??null,limit:`<= ${limits.maxCbP50}ms`},
    ]:[]),
  ]

  const report={
    throttle:opt.throttle,
    bootSec:+(bootMs/1000).toFixed(2),
    bootHeapMB,
    bootRequests:bootReqs.length,
    bootKB:bootReqs.reduce((s,r)=>s+r.kb,0),
    workerBeforeReveal,
    resizeWarnings,
    drive:driveStats,
    limits,
    gates,
    bootProfile,
    driveProfile,
    errors,
  }
  await mkdir(opt.out,{recursive:true})
  const outFile=join(opt.out,`mobile-boot${opt.throttle?'-4g':''}.json`)
  await writeFile(outFile,JSON.stringify(report,null,2)+'\n')

  console.log(`Mobile boot (4x CPU${opt.throttle?' + 4G':''}): ${report.bootSec}s | heap=${bootHeapMB}MB | reqs=${report.bootRequests} (${report.bootKB}KB) | workerBeforeReveal=${workerBeforeReveal} | resizeWarnings=${resizeWarnings.length}`)
  if(driveStats){
    console.log(`Drive (${driveSec}s): FPS=${driveStats.fps} 1%low=${driveStats.low1Pct} | dt p50=${driveStats.dtP50} p95=${driveStats.dtP95} p99=${driveStats.dtP99} max=${driveStats.dtMax} | cb p50=${driveStats.cbP50} p99=${driveStats.cbP99} | res=${driveStats.resStart}->${driveStats.resEnd} (${driveStats.resChanges} changes) | >33ms=${driveStats.over33} >50ms=${driveStats.over50} >100ms=${driveStats.over100}`)
  }
  if(bootProfile){
    console.log(`\n=== BOOT CPU (${(bootProfile.totalMs/1000).toFixed(1)}s) ===`)
    for(const r of bootProfile.top.slice(0,12))console.log(`  ${String(r.pct).padStart(5)}%  ${String(r.ms).padStart(5)}ms  ${r.fn}`)
  }
  if(driveProfile){
    console.log(`\n=== DRIVE CPU (${(driveProfile.totalMs/1000).toFixed(1)}s) ===`)
    for(const r of driveProfile.top.slice(0,12))console.log(`  ${String(r.pct).padStart(5)}%  ${String(r.ms).padStart(5)}ms  ${r.fn}`)
  }
  console.log(`Saved report to ${outFile}`)

  if(opt.strict){
    console.log('\n=== STRICT GATES ===')
    for(const g of gates)console.log(`  [${g.ok?'PASS':'FAIL'}] ${g.name}: ${g.actual} (expected ${g.limit})`)
    const failed=gates.filter(g=>!g.ok)
    assert.equal(failed.length,0,`strict mobile boot gates failed: ${failed.map(g=>`${g.name}=${g.actual} (${g.limit})`).join(', ')}`)
  }
}finally{
  await browser.close()
  await server.stop?.()
}
