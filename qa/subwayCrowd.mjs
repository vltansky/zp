import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {subways} from '../src/underpass.ts'

const [out='dist/subway-crowd',file='dist/Zaporizhzhia.html']=process.argv.slice(2)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:880,height:552}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(file).href+'?qa&reference')
  const settle=n=>page.waitForFunction(n=>window.sim?.stats.frames>n+6&&!sim.district.queue.length&&!sim.glazing.busy,n)
  await settle(0)
  for(const [i,s] of subways.entries()){
    const f=s.flights[0],name=i?'steel':'mall'
    await settle(await page.evaluate(([p,target])=>{
      const {ui,city,jump,stats,sky}=sim
      document.body.classList.add('clean')
      ui.paused=true;ui.traffic=true;sky.hour=14;sky.set()
      jump({...city.places[0],p,target})
      sim.player.pitch=-.24
      return stats.frames
    },[f.point(f.end+3.35),f.origin]))
    for(const [j,count] of [0,82,140,300,2200].entries()){
      const result=await page.evaluate(n=>{
        const {foot,player,traffic,world,district,renderer,stats}=sim
        const users=foot.people.filter(w=>w.edge.crossing)
        let contacts=0,blocked=0,buried=0,jumps=0,ms=0
        for(let k=0;k<n;k++){
          traffic.frame(player,.05)
          const heights=users.map(w=>w.y)
          const t=performance.now()
          foot.frame(player,.05)
          ms+=performance.now()-t
          for(const [a,w] of users.entries()){
            const {x,y,z}=w,walk=w.edge.crossing,level=walk.sample(x,z)
            if(Math.abs(y-heights[a])>.1)jumps++
            if(Math.abs(y-(level?.y??world.ground(x,z)))>.015)buried++
            if(!level&&world.street(x,z,false,true).d<.4)blocked++
            if(!level||level.top){
              if(district.obstacle(x,z,.3)||traffic.obstacle(x,z,.31)||!level&&world.wall(x,z,.3))blocked++
            }
            if(foot.people.some(o=>o!==w&&Math.abs(y-o.y)<1.85&&Math.hypot(x-o.x,z-o.z)<.60))contacts++
          }
        }
        renderer.shadowMap.needsUpdate=true
        return {frame:stats.frames,contacts,blocked,buried,jumps,ms,steps:n,lost:renderer.getContext().isContextLost(),
          users:users.map(w=>({seed:w.seed,x:w.x,z:w.z,y:w.y,metres:w.metres,speed:w.speed}))}
      },count)
      await settle(result.frame)
      report.push({name,j,...result})
      if(j<4)await page.screenshot({path:out+'/'+name+j+'.png'})
      console.log(name,j,result.contacts,result.blocked,result.buried,result.jumps,result.users.map(w=>Math.floor(w.metres)))
    }
  }
  await writeFile(out+'/report.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
  for(const r of report){
    assert.ok(r.users.length>=4&&!(r.contacts||r.blocked||r.buried||r.jumps||r.lost),r.name+'-'+r.j)
    if(r.j===4)assert.ok(r.users.every(w=>w.metres>75),'stalled at '+r.name)
  }
}finally{await browser.close()}
