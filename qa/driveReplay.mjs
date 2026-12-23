// node qa/driveReplay.mjs [dist/Zaporizhzhia.html] [4]
// One fresh offline world per CPU rate. Warm repeats reuse its caches and
// shaders. CDP throttles the renderer CPU, not a physical low-end GPU.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {withBrowser,openGame,freshStandalone} from './harness.mjs'
import {driveGaps,sampleDrive} from './driveGaps.mjs'

// Rebuild before hashing: the digest must stay equal through every pass.
const taa=process.argv.includes('--taa')
const file=process.argv[2]??await freshStandalone()
const throttle=Number(process.argv[3]??4)
assert.ok(Number.isFinite(throttle)&&throttle>1)
const digest=async()=>createHash('sha256').update(await readFile(file)).digest('hex')
const sha=await digest(),viewport={width:1280,height:800},duration=24000

// The camera follows a prescribed Tavria pose after each physics update.
// Traffic still runs, but cannot divert one pass onto a different street.
function prepare(duration){
  const {player:p,city,sky,renderer,district,ui,world,resize,jump}=sim
  if(new URLSearchParams(location.search).has('qa')||!ui.traffic||ui.paused||
    !document.querySelector('#model').selectedOptions[0].text.includes('Таврія'))
    throw Error('Expected adaptive graphics, active traffic and the Tavria')
  // Changing presets resets the production adaptive budget before each pass.
  sky.quality=0;resize();sky.quality=1;sky.hour=14;sky.weather='Clear';sky.set();resize()
  jump(city.places.find(place=>place.id==='april'))
  p.toggle('opening')
  if(!p.drive||Math.hypot(p.x-69,p.z+478)>3)throw Error('Unexpected launch lane')
  const points=[[p.x,p.z],...city.roads.find(road=>road.id===160348224).p]
  const ends=[0]
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[a,b]=points[i]
    ends.push(ends.at(-1)+Math.hypot(a-x,b-z))
  }
  const speed=20,length=speed*duration/1000
  if(ends.at(-1)<length)throw Error('Drive extends past Sobornyi')
  const frame=ui.frame
  let metres=0
  window.driveReplay={
    length,
    start(){
      const start=performance.now()
      ui.frame=function(...args){
        frame.apply(this,args)
        metres=Math.min(length,(performance.now()-start)*speed/1000)
        const i=ends.findIndex(end=>end>=metres&&end>0)
        const [x,z]=points[i-1],[a,b]=points[i],t=(metres-ends[i-1])/(ends[i]-ends[i-1])
        p.x=x+(a-x)*t;p.z=z+(b-z)*t;p.y=world.ground(p.x,p.z,p.y)
        p.yaw=Math.atan2(a-x,z-b);p.speed=speed
      }
    },
    metrics:()=>({metres,scale:renderer.getPixelRatio(),reduced:sky.reduced,
      queue:district.queue.length,used:district.workerStats.used,failed:district.workerStats.failed}),
    stop(){ui.frame=frame;delete window.driveReplay}
  }
}

await withBrowser(async browser=>{
  const errors=[]
  console.log(JSON.stringify({sha,taa,chrome:browser.version(),viewport,duration,quality:1,traffic:true,metres:480}))
  for(const rate of [1,throttle]){
    // The standalone exposes sim for a query containing "qa", but only a
    // parameter named qa disables adaptation. Keep the production loop intact.
    const {page,errors:pageErrors}=await openGame(browser,{file,query:'benchmark=qa&menu'+(taa?'&taa':''),viewport,deviceScaleFactor:1,offline:true,frames:false,
      setup:async page=>{
        page.setDefaultNavigationTimeout(180000)
        const cdp=await page.context().newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate',{rate})
      }})
    await page.locator('#playCity').click({timeout:180000})
    for(const pass of ['cold','warm']){
      await page.evaluate(prepare,duration)
      const rows=await page.evaluate(sampleDrive,duration)
      const first=rows[0],last=rows.at(-1),gaps=driveGaps(rows)
      const scale=rows.filter((row,i)=>!i||row.scale!==rows[i-1].scale||row.reduced!==rows[i-1].reduced)
        .map(row=>[Math.round(row.ms-first.ms),row.scale,row.reduced])
      const result={rate,pass,...gaps,scale,metres:last.metres,queuedFrames:rows.filter(r=>r.queue).length,
        peakQueue:Math.max(...rows.map(r=>r.queue)),endQueue:last.queue,workerUsed:last.used-first.used,failed:last.failed}
      console.log(JSON.stringify(result))
      assert.ok(gaps.frames&&last.metres===480&&!gaps.hiddenMs&&!gaps.pausedMs&&!last.failed,'Interrupted drive or worker failure')
    }
    errors.push(...pageErrors)
    await page.close()
  }
  assert.deepEqual(errors,[])
  assert.equal(await digest(),sha)
},{throttle:true})
