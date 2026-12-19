import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,settle} from './harness.mjs'
import {subways} from '../src/underpass.ts'

const [out='dist/crossings',file,mode='reference']=process.argv.slice(2)
await mkdir(out,{recursive:true})
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,query:'qa&'+mode,viewport:{width:840,height:552},frames:3,console:true})
  const report=[]
  for(const [i,s] of subways.entries())for(const reverse of [false,true]){
    const [a,b]=s.flights.slice(reverse&&!s.straight?2:0).slice(0,2)
    const [from,to]=reverse?[b,a]:[a,b]
    const id=(i?'steel':'mall')+(reverse?'-back':'')
    const points=[from.point(from.end+1.48),from.point(from.end*.65),from.origin,s.point(s.length/2),to.origin,to.point(to.end*.65),to.point(to.end+1.48)]
    await page.evaluate(([p,target])=>{
      const {jump,city,sky,ui}=sim
      document.body.classList.add('clean')
      ui.paused=true
      sky.hour=14;sky.set()
      jump({...city.places[0],p,target})
    },points)
    await settle(page)
    for(let j=1;j<points.length;j++){
      const data=await page.evaluate(({goal,next,j})=>{
        const {player:p,stats,world}=sim
        p.speed=0
        for(let k=0;k<1700;k++){
          if(Math.hypot(goal[0]-p.x,goal[1]-p.z)<.045)break
          p.yaw=Math.atan2(goal[0]-p.x,p.z-goal[1])
          p.tick(.01,1,0,false,false,false)
        }
        p.speed=0
        p.pitch=j===1?-.32:j===4||j===5?.22:0
        if(next)p.yaw=Math.atan2(next[0]-p.x,p.z-next[1])
        const gap=Math.hypot(goal[0]-p.x,goal[1]-p.z)
        return {gap,x:p.x,z:p.z,y:p.y,depth:world.ground(p.x,p.z)-p.y,below:p.belowStreet,free:p.free(p.x,p.z),frames:stats.frames}
      },{goal:points[j],next:points[j+1],j})
      await settle(page)
      const view=await page.evaluate(()=>{
        const {cam,stats,renderer,player}=sim
        const sample=player.passage?.sample(cam.position.x,cam.position.z,.08)
        return {lost:renderer.getContext().isContextLost(),draws:stats.draws,triangles:stats.triangles,cam:cam.position.toArray(),clearance:sample?cam.position.y-sample.y:null}
      })
      const key=id+'-'+j
      report.push({key,...data,...view})
      await page.screenshot({path:out+'/'+key+'.png'})
      console.log(key,data.gap.toFixed(3),data.depth.toFixed(2),view.clearance?.toFixed(2))
      assert.ok(!view.lost&&data.free&&data.gap<.05,key)
      if(j===3)assert.ok(data.below&&data.depth>3&&view.clearance>.5&&view.clearance<2.79,key)
      if(j===6)assert.ok(!data.below&&Math.abs(data.depth)<.02,key)
    }
  }
  await writeFile(out+'/report.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
})
