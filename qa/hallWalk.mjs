import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const [folder,source='dist/Zaporizhzhia.html']=process.argv.slice(2)
assert.ok(folder)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(source).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  for(const [name,id,column] of [['baida',9298377,false],['library',60905925,false],
    ['mahar',127596501,false],['column',127596501,true]]){
    const pose=await page.evaluate(({id,column})=>{
      const {world,jump,city,stats}=sim
      const a=world.approaches.find(a=>a.buildingId===id)
      const u=column?a.solids[3][0]:0
      const x=a.x+a.u*u,z=a.z+a.v*u
      const start=[x-a.v*8,z+a.u*8]
      sim.ui.traffic=false
      jump({...city.places[0],p:start,target:[x,z]},{yaw:Math.atan2(a.v,a.u),pitch:0,hour:14,fov:64})
      return {frame:stats.frames,start,x,z,u:a.u,v:a.v,floor:a.floor}
    },{id,column})
    // The collision test must see the completed tile including streamed furniture.
    await page.waitForFunction(n=>sim.stats.frames>n+6&&!sim.district.queue.length,pose.frame)
    const result=await page.evaluate(({start,x,z,u,v})=>{
      const {player:p,world}=sim
      const shift=Math.hypot(p.x-start[0],p.z-start[1])
      const initial=world.ground(p.x,p.z)
      for(let i=0;i<330;i++)p.tick(1/60,1,0,false,false,false)
      p.speed=p.side=0
      const grade=world.ground(p.x,p.z)
      return {shift,gain:grade-initial,grade,clearance:(p.z-z)*u-(p.x-x)*v,
        free:p.free(p.x,p.z),onFoot:!p.drive,lost:sim.renderer.getContext().isContextLost()}
    },pose)
    console.log(name,result)
    report.push({name,pose,result})
    await page.screenshot({path:folder+'/'+name+'.png'})
    if(result.shift>.001||!result.free||result.lost||!result.onFoot||
      (column?result.clearance<2.3||result.clearance>3:
        result.clearance<=0||result.clearance>.65||Math.abs(result.grade-pose.floor)>.02))errors.push(name)
  }
  await writeFile(folder+'/stairs.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
