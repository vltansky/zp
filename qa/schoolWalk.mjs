import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {schools} from '../src/schoolSites.ts'
import {withBrowser,openGame} from './harness.mjs'

const [folder,file]=process.argv.slice(2)
assert.ok(folder)
await mkdir(folder,{recursive:true})
const report=[]
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,viewport:{width:1120,height:680},frames:4,noRaster:true})
  // Use the built game's route geometry. A stale standalone file must
  // fail instead of replaying doors from the current checkout.
  const routes=await page.evaluate(()=>[...sim.world.doors].flatMap(([building,doors])=>
    doors.filter(d=>d.source==='school').map(d=>({id:building.id,step:d.p,path:d.to}))))
  // 2d110a2: authored porch steps own the entrance, so #23 keeps its edge-5
  // steps instead of a lane shortcut and #1 gains one. Matches qa/schoolWalk.spec.ts.
  assert.deepEqual(routes.map(r=>schools.get(r.id)).sort((a,b)=>a-b),[1,15,25,31,44,45,78,80,94,108])
  for(const {id,step,path} of routes){
    const length=Math.hypot(path[0]-step[0],path[1]-step[1])
    const landing=step.map((v,i)=>v+(path[i]-v)*.85/length)
    for(const [direction,p,q] of [['in',path,landing],['out',landing,path]]){
      const frame=await page.evaluate(({p,q})=>{
        sim.ui.traffic=false
        sim.jump({...sim.city.places[0],p,target:q},{x:p[0],z:p[1],yaw:Math.atan2(q[0]-p[0],p[1]-q[1]),hour:14,pitch:-.08,fov:72})
        return sim.stats.frames
      },{p,q})
      // Wait for the entrance and its neighbouring tiles before the
      // first physics tick so fences and low furniture participate.
      await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,frame)
      const result=await page.evaluate(({p,q})=>{
        const r=sim.player
        const start=Math.hypot(r.x-p[0],r.z-p[1])
        const remaining=()=>Math.hypot(r.x-q[0],r.z-q[1])
        for(let i=0;i<600&&remaining()>.1;i++)r.tick(1/60,1,0,false,false,false)
        r.speed=r.side=0
        return {start,end:remaining(),free:r.free(r.x,r.z),walking:!r.drive}
      },{p,q})
      const name='school'+schools.get(id)+'-'+direction
      console.log(name,result.end,result.free)
      report.push({name,p,q,...result})
      if(!result.walking||!result.free||result.start>.1||result.end>.12)errors.push(name)
    }
  }
  await writeFile(folder+'/walk.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
})
