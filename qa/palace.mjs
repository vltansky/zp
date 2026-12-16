import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import views from './shoreViews.json' with {type:'json'}
import {atriumPoint,atriumRadius,fixtures} from '../src/palacePlan.ts'

const folder=process.argv[2]??'dist/palace'
await mkdir(folder,{recursive:true})
const url=pathToFileURL(resolve(process.argv[3]??'dist/Zaporizhzhia.html'))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  for(const id of ['palace','quay','canopy']){
    const pose=views.find(v=>v.id===id)
    await page.goto(url.href+'?qa&reference&v='+id+'#river-'+id)
    await page.waitForFunction(()=>window.sim?.stats.frames>6&&!sim.district.queue.length)
    await page.evaluate(()=>document.body.classList.add('clean'))
    for(const q of [0,2,1]){
      const start=await page.evaluate(q=>{sim.sky.quality=q;sim.sky.set();return sim.stats.frames},q)
      await page.waitForFunction(f=>sim.stats.frames>f+8&&!sim.district.queue.length,start)
      const state=await page.evaluate(()=>{
        const {player:p,renderer,stats}=sim
        return {x:p.x,z:p.z,blocked:!p.free(p.x,p.z),lost:renderer.getContext().isContextLost(),draws:stats.draws}
      })
      assert.ok(!state.lost&&!state.blocked&&Math.hypot(state.x-pose.x,state.z-pose.z)<.01)
      report.push({id,q,...state})
      await page.screenshot({path:folder+'/'+id+'-'+q+'.png'})
    }
  }
  // Replay in fixed simulation steps so frame pacing cannot hide a skipped stair.
  const walk=await page.evaluate(({center,fixtures})=>{
    const {player:p}=sim,steps=[]
    for(let i=0;i<520;i++){
      const y=p.y
      p.tick(.02,1,0,false,false,false)
      if(p.y-y>.05)steps.push(Math.round(100*(p.y-y)))
    }
    return {steps,radius:Math.hypot(p.x-center[0],p.z-center[1]),free:p.free(p.x,p.z),
      solid:fixtures.every(f=>!p.free(...f.p))}
  },{center:atriumPoint(0,0),fixtures})
  console.log(walk)
  assert.ok(walk.free&&walk.solid)
  assert.ok(Math.abs(walk.radius-atriumRadius-.32)<.05)
  assert.equal(walk.steps.length,3)
  assert.ok(walk.steps.every(s=>s>=11&&s<=13))
  await page.screenshot({path:folder+'/door.png'})
  assert.deepEqual(errors,[])
  await writeFile(folder+'/results.json',JSON.stringify({report,walk,errors},null,2))
}finally{await browser.close()}
