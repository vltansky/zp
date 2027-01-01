import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[2],offline:true,viewport:{width:1120,height:680},frames:3,console:true,noRaster:true})
  const report=await page.evaluate(()=>{
    const {ui,player:p,world:w,district}=sim
    ui.paused=true
    district.update(2241,1201,.67,1)
    district.load(Infinity)
    const xy=(u,v)=>[2265.835+.777*u-.629*v,1170.165+.629*u+.777*v]
    const walk=route=>{
      const [x,z]=route[0]
      Object.assign(p,{x,z,y:w.ground(x,z),drive:false,vertical:0,speed:0,side:0})
      let ticks=0,step=0,above=0
      for(const [a,b] of route.slice(1)){
        for(let i=0;Math.hypot(p.x-a,p.z-b)>.074;i++){
          if(i>1450)return {stuck:[p.x,p.z],target:[a,b]}
          const old=p.y
          p.yaw=Math.atan2(a-p.x,p.z-b)
          p.tick(1/60,1,0,false,false,false)
          step=Math.max(step,Math.abs(p.y-old))
          above=Math.max(above,p.y-w.height(p.x,p.z))
          ticks++
        }
      }
      return {ticks,step,above}
    }
    const routes=[]
    for(const s of [-1,1]){
      const route=[xy(s*22.5,16),xy(s*22.5,1),xy(s*3,1)]
      routes.push(walk(route),walk(route.reverse()))
    }
    return {routes,raised:[-47,38].map(u=>!p.free(...xy(u,37),false)),
      trees:[-7,.3,7.2].map(u=>!p.free(...xy(u,11+Math.cos(u)),false)),
      lamps:[-60,-39,30,53].map(u=>!p.free(...xy(u,44),false))}
  })
  console.log(JSON.stringify(report))
  assert.deepEqual(errors,[])
  for(const r of report.routes)assert.ok(!r.stuck&&r.step<.04&&r.above>.44,JSON.stringify(r))
  assert.ok(report.raised.every(Boolean)&&report.lamps.every(Boolean)&&report.trees.every(Boolean))
})
