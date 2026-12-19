import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {withBrowser,watchErrors,loadGame,settle} from './harness.mjs'
import views from './revealViews.json' with {type:'json'}

const folder=resolve(process.argv[2]??'dist/recess-walk')
const file=process.argv[3]
await mkdir(folder,{recursive:true})
const report=[]
await withBrowser(async browser=>{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  const errors=watchErrors(page,{console:true})
  async function capture(label){
    await settle(page)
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
    await loadGame(page,{file,query:'qa&reference&check='+key,hash:'facade-'+v.id,frames:5})
    await settle(page,{frames:0,glazing:false})
    await page.evaluate(()=>document.body.classList.add('clean'))
    const before=await capture(key+'-approach')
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
    const door=await capture(key+'-landing')
    report.push({key,before,walk,door})
  }
  assert.deepEqual(errors,[])
  await writeFile(folder+'/walk.json',JSON.stringify(report,null,2))
})
