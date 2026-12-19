import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
import {launch,openGame,freshStandalone} from './harness.mjs'

const [fileArg,out='dist/walk-performance.json',note='',preset='1']=process.argv.slice(2)
assert.ok(preset==='0'||preset==='1','Expected quality 0 or 1 after the report note')
const quality=Number(preset)
// Resolve (and rebuild if stale) before hashing, so the sha names the file under test.
const file=fileArg??await freshStandalone()
const hash=async()=>createHash('sha256').update(await readFile(file)).digest('hex')
const sha=await hash()
const views=JSON.parse(await readFile('qa/herbaceousViews.json','utf8'))
const poses=[{id:'from-entrance',x:6.3,z:-147.24,yaw:-1.32,pitch:.105,fov:70,hour:14},
  ...views.filter(c=>c.id==='april-verge'||c.id==='stop')]
const errors=[],rows=[],viewport={width:1280,height:800}
const browser=await launch({throttle:true})
// Run on the empty page before navigation. A stalled control does not
// turn an unavailable cadence sample into a fabricated refresh rate.
function idleCadence(){
  if(typeof requestAnimationFrame!=='function')return null
  return new Promise(resolve=>{
    const intervals=[]
    let previous,handle,warmup=12
    const timeout=setTimeout(()=>{cancelAnimationFrame(handle);resolve(null)},10000)
    function tick(now){
      if(!warmup)intervals.push(now-previous)
      else warmup--
      previous=now
      if(intervals.length<60){handle=requestAnimationFrame(tick);return}
      clearTimeout(timeout)
      resolve(intervals)
    }
    handle=requestAnimationFrame(tick)
  })
}

// Only the game's render callback advances stats.frames. Measure its
// synchronous work, including driver stalls, without blocking on gl.finish().
function timeRender(){
  const schedule=window.requestAnimationFrame
  if(typeof schedule!=='function')return
  window.requestAnimationFrame=function(callback){
    return schedule.call(window,function(timestamp){
      const stats=window.sim?.stats,frame=stats?.frames
      const start=performance.now()
      const value=callback.call(this,timestamp)
      if(stats&&frame!==stats.frames)window.walkTiming={frame:stats.frames,ms:performance.now()-start}
      return value
    })
  }
}

const start=new Date().toISOString()
try{
  for(const pose of poses){
    // Start each run in the same distant district. This evicts the walk's
    // pages without measuring browser startup as if it were GPU workload.
    // Own handlers, not openGame's console:true: errors span all poses and the
    // report keeps them truncated to 320 characters.
    let idle
    const {page}=await openGame(browser,{file,hash:'damba',viewport,deviceScaleFactor:1,init:timeRender,frames:6,timeout:180000,
      setup:async page=>{
        page.setDefaultTimeout(180000)
        page.on('pageerror',e=>errors.push(e.message))
        page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
        idle=await page.evaluate(idleCadence)
      }})
    await page.waitForFunction(()=>!sim.district.queue.length&&!sim.glazing.busy)
    const row=await page.evaluate(async({pose,quality,idle})=>{
      const {sky,stats,district,glazing,player,renderer,city,jump,resize}=sim
      const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
      const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
      const timerQuery=!!gl.getExtension('EXT_disjoint_timer_query_webgl2')
      const frame=()=>new Promise(requestAnimationFrame)
      const round=v=>Math.round(v*100)/100
      function intervals(values){
        if(!values?.length||!values.every(Number.isFinite))return null
        const sorted=values.slice().sort((a,b)=>a-b)
        const rank=p=>round(sorted[Math.ceil(sorted.length*p)-1])
        return {frames:values.length,p50:rank(.5),p95:rank(.95),peak:rank(1)}
      }
      function summary(samples){
        const last=samples.at(-1)
        return {...intervals(samples.map(s=>s.ms)),activeMs:intervals(samples.map(s=>s.active)),
          draws:last.draws,triangles:last.triangles,peakDraws:Math.max(...samples.map(s=>s.draws)),
          peakTriangles:Math.max(...samples.map(s=>s.triangles))}
      }
      const sample=()=>({ms:stats.dt*1000,draws:stats.draws,triangles:stats.triangles,
        active:window.walkTiming?.frame===stats.frames?window.walkTiming.ms:null})
      document.body.classList.add('clean')
      sky.weather='Clear';sky.hour=pose.hour;sky.quality=quality;sky.set();resize()
      // Quality 0 changes both the framebuffer size and page radius. Let the
      // distant district finish applying the preset before starting the jump.
      const change=performance.now()
      do{
        await frame()
        if(performance.now()-change>150000)throw Error('Quality change did not settle')
      }while(district.queue.length||glazing.busy)
      const resolution=[gl.drawingBufferWidth,gl.drawingBufferHeight]
      const startupMs=round(performance.now()),cold=[]
      const t=performance.now()
      jump({...city.places[0],p:[pose.x,pose.z],target:[pose.x+Math.sin(pose.yaw),pose.z-Math.cos(pose.yaw)]},pose)
      const jumpMs=round(performance.now()-t)
      // Include the synchronous arrival and defer the end of the cold period
      // until the final page and six reflection faces have actually rendered.
      let quiet=0
      do{
        await frame()
        cold.push(sample())
        quiet=district.queue.length||glazing.busy?0:quiet+1
        if(performance.now()-t>150000)throw Error('Walk did not settle')
      }while(quiet<6)
      const loadMs=round(performance.now()-t)
      const measure=async count=>{
        const samples=[]
        for(let i=0;i<count;i++){
          await frame()
          if(district.queue.length||glazing.busy)throw Error('Unexpected streaming during stationary sample')
          samples.push(sample())
        }
        return summary(samples)
      }
      for(let i=0;i<12;i++)await frame()
      const settled=await measure(120)
      const lawn=district.scene.getObjectByName('lawn')
      const herbs=lawn?.parent?.isGroup?lawn.parent.children.filter(m=>m!==lawn&&m.visible):[]
      let withoutHerbs
      if(herbs.length){
        // A diagnostic only, after the primary sample. Hide the added meshes
        // in this isolated tab to count their exact contribution to the draw.
        for(const m of herbs)m.visible=false
        for(let i=0;i<6;i++)await frame()
        withoutHerbs=await measure(60)
      }
      return {pose,gpu,timerQuery,resolution,quality:sky.quality,idleMs:intervals(idle),startupMs,jumpMs,loadMs,cold:summary(cold),settled,withoutHerbs,
        instances:herbs.map(m=>[m.name,m.count]),pages:district.pages.size,
        free:player.free(player.x,player.z)&&Math.hypot(player.x-pose.x,player.z-pose.z)<.001,
        lost:gl.isContextLost(),multi:renderer.extensions.has('WEBGL_multi_draw')}
    },{pose,quality,idle})
    rows.push(row)
    console.log(JSON.stringify(row))
    await page.close()
  }
  await writeFile(out,JSON.stringify({sha,start,end:new Date().toISOString(),note,chrome:browser.version(),viewport,
    quality,weather:'Clear',traffic:'frozen',rows,errors},null,2))
  assert.equal(sha,await hash())
  assert.deepEqual(errors,[])
  assert.ok(rows.length===3&&rows.every(r=>r.quality===quality&&!r.lost&&r.free&&r.settled.frames===120))
}finally{await browser.close()}
