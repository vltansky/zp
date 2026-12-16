import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import views from './revealViews.json' with {type:'json'}

const folder=resolve(process.argv[2]??'dist/recess-walk')
const url=pathToFileURL(resolve(process.argv[3]??'dist/Zaporizhzhia.html'))
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  async function settle(label){
    const frame=await page.evaluate(()=>sim.stats.frames)
    await page.waitForFunction(f=>sim.stats.frames>=f+6&&!sim.district.queue.length&&!sim.glazing?.busy,frame)
    await page.screenshot({path:folder+'/'+label+'.png'})
    const state=await page.evaluate(()=>{
      const {player:p,renderer,stats}=sim
      return {x:p.x,z:p.z,y:p.y,lost:renderer.getContext().isContextLost(),free:p.free(p.x,p.z),draws:stats.draws}
    })
    assert.ok(state.free&&!state.lost,label)
    return state
  }
  for(const [key,id] of [['fan',163557381],['tre',163557382]]){
    const v=views.find(c=>c.id===key+'-gate')
    await page.goto(url.href+'?qa&reference&check='+key+'#facade-'+v.id)
    await page.waitForFunction(()=>window.sim?.stats.frames>5&&!sim.district.queue.length)
    await page.evaluate(()=>document.body.classList.add('clean'))
    const before=await settle(key+'-approach')
    assert.ok(Math.hypot(before.x-v.x,before.z-v.z)<.01)
    const walk=await page.evaluate(id=>{
      const {player:p,world}=sim
      const a=world.approaches.find(r=>r.buildingId===id)
      const depth=()=>a.u*(p.z-a.z)-a.v*(p.x-a.x)
      const free=(u,d)=>p.free(a.x+u*a.u-d*a.v,a.z+u*a.v+d*a.u)
      const steps=[]
      p.yaw=Math.atan2(a.v,a.u)
      // Advance the live movement model at a fixed cadence. Extra ticks
      // against the closed door detect sticking or drifting through it.
      for(let i=0;i<600;i++){
        const y=p.y
        p.tick(.02,1,0,false,false,false)
        if(p.y-y>.085)steps.push(Math.round((p.y-y)*100))
      }
      return {depth:depth(),delta:p.y-a.floor,steps,rails:[-1,1].every(s=>!free(3.64*s,5.62)),
        walls:[-1,1].every(s=>!free(2.76*s,1)),clear:free(0,5.62)&&free(0,1.15)}
    },id)
    console.log(key,walk)
    assert.ok(walk.rails&&walk.walls&&walk.clear)
    assert.ok(walk.depth>=.49&&walk.depth<.56&&Math.abs(walk.delta)<.01)
    assert.ok(walk.steps.length>=6&&walk.steps.every(h=>h<=16))
    const door=await settle(key+'-landing')
    report.push({key,before,walk,door})
  }
  assert.deepEqual(errors,[])
  await writeFile(folder+'/walk.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
