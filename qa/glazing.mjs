import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const out=process.argv[2]??'dist/glazing'
const views=JSON.parse(await readFile('qa/housingViews.json','utf8'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
  await mkdir(out,{recursive:true})
  await page.goto(pathToFileURL(resolve('dist/Zaporizhzhia.html')).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  await page.evaluate(()=>{
    const {renderer,glazing,stats}=sim
    const render=renderer.render.bind(renderer)
    document.body.classList.add('clean')
    sim.events=[]
    // Observe real render targets. A counter on the scheduler alone cannot
    // catch a six-face render accidentally called inside each face callback.
    renderer.render=(scene,cam)=>{
      const rt=renderer.getRenderTarget()
      if(!rt?.isWebGLCubeRenderTarget||rt.width!==128)return render(scene,cam)
      const t=performance.now()
      const old=renderer.info.programs.length
      render(scene,cam)
      sim.events.push({frame:stats.frames,face:renderer.getActiveCubeFace(),ms:performance.now()-t,
        programs:renderer.info.programs.length-old,drops:sim.sky.drops.visible,dt:stats.dt*1000})
    }
  })
  const report=[]
  for(const [id,hour,weather,quality] of [['pat6',14,'Clear',1],['pat8',14,'Clear',1],['near44',14,'Clear',2],
    ['near44',14,'Rain',1],['near44',20,'Rain',1],['near44',21,'Clear',1],['near44',14,'Clear',0],['near44',14,'Clear',1],['second',14,'Clear',1]]){
    const pose=views.find(v=>v.id===id)
    const start=await page.evaluate(({pose,hour,weather,quality})=>{
      const {sky,stats,jump,city}=sim
      sim.events=[]
      Object.assign(sky,{hour,weather,quality})
      sky.set()
      jump({...city.places[0],p:[pose.x,pose.z],target:[pose.x+Math.sin(pose.yaw),pose.z-Math.cos(pose.yaw)]},pose)
      sim.resize()
      return stats.frames
    },{pose,hour,weather,quality})
    await page.waitForFunction(n=>sim.stats.frames>=n+16&&!sim.district.queue.length&&!sim.glazing.busy,start)
    // Only the roaming probe reports busy. At the second entrance the three
    // fixed probes update one per frame after the last streamed cell arrives.
    if(id==='second')await page.waitForFunction(n=>sim.stats.frames>=n+3,await page.evaluate(()=>sim.stats.frames))
    const result=await page.evaluate(()=>{
      const {renderer,glazing,events,cam,player}=sim
      return {events,fixed:glazing.ready.value,ready:glazing.streetReady.value,
        offset:Math.hypot(glazing.streetCenter.value.x-cam.position.x,glazing.streetCenter.value.z-cam.position.z),
        free:player.free(player.x,player.z),lost:renderer.getContext().isContextLost(),target:renderer.getRenderTarget()===null}
    })
    const enabled=quality>0&&id!=='second'
    assert.equal(result.ready,Number(enabled),id)
    assert.equal(result.fixed,Number(id==='second'))
    assert.ok(result.target&&result.free&&!result.lost)
    if(enabled)assert.ok(result.offset<.1,id)
    assert.deepEqual(result.events.map(e=>e.face),enabled?[0,1,2,3,4,5]:[])
    assert.equal(new Set(result.events.map(e=>e.frame)).size,result.events.length)
    const name=[id,hour,weather,quality].join('-')
    report.push({name,...result})
    console.log(name,result.ready,result.events.length)
    await page.screenshot({path:out+'/'+name+'.png'})
  }
  assert.deepEqual(errors,[])
  await writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const dark=report.find(row=>row.name==='near44-20-Rain-1')
  assert.ok(dark.events.every(e=>e.programs===0),'sunset must not compile new material variants')
  assert.ok(report.every(row=>row.events.every(e=>!e.drops)),'falling rain must not freeze on the glass')
}finally{await browser.close()}
