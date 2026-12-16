import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await browser.newPage({offline:true,viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await page.goto(pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html')).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>3)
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
}finally{await browser.close()}
