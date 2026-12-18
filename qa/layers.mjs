import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const read=async file=>JSON.parse(await readFile(file,'utf8'))
const [folder='dist/layers',source='dist/Zaporizhzhia.html',views]=process.argv.slice(2)
const details=await read('data/details.json')
const cameraList=views?await read(views):[]
const kinds=['kiosk','playground','signal','shelter','fence','pitch','wall','gate','bicycle_parking','waste_disposal']
const url=pathToFileURL(resolve(source))
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  await mkdir(folder,{recursive:true})
  const page=await browser.newPage({viewport:{width:1120,height:680},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.goto(url.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>2)
  if(!views){
    // Search using real footprints, independent of whether the loaded build
    // already contains this layer. Reuse the saved poses on subsequent runs.
    for(const kind of kinds){
      const options=details.filter(r=>r.kind===kind&&
        (kind!=='pitch'||r.sport==='basketball')&&(kind!=='fence'&&kind!=='wall'||r.p.length>=3))
      options.sort((a,b)=>Math.hypot(...a.p[0])-Math.hypot(...b.p[0]))
      const c=await page.evaluate(({options,kind})=>{
        const {world}=sim
        for(const r of options){
          const line=['fence','wall'].includes(kind)
          const points=line?r.p.slice(0,2):r.p
          const [u,v]=[0,1].map(i=>points.reduce((sum,p)=>sum+p[i],0)/points.length)
          if(line&&Math.hypot(u-points[0][0],v-points[0][1])<4)continue
          const a=line?Math.atan2(points[1][1]-points[0][1],points[1][0]-points[0][0]):r.angle??0
          const d=kind==='pitch'?16:kind==='playground'?10:kind==='signal'?8:kind==='kiosk'?6.5:7
          for(const shift of [0.39,-.34,0,1,-1,2,3]){
            const theta=a+shift+(kind==='signal'?1.57:0)
            const x=u-d*Math.sin(theta),z=v+d*Math.cos(theta)
            if([1,.85,.65,.4].some(f=>world.wall(u+(x-u)*f,v+(z-v)*f,.4)||world.wet(u+(x-u)*f,v+(z-v)*f)))continue
            return {id:kind,ref:r.id,x,z,yaw:Math.atan2(u-x,z-v),pitch:Math.atan2(world.ground(u,v)-world.ground(x,z)+(kind==='signal'?1:-.35),d),fov:51}
          }
        }
      },{options,kind})
      assert.ok(c,kind)
      cameraList.push(c)
    }
    for(const v of await read('qa/quarterViews.json'))if(['route-kiosk','from-entrance','slab-entry'].includes(v.id))cameraList.push(v)
  }
  await writeFile(folder+'/poses.json',JSON.stringify(cameraList,null,2))
  for(const c of cameraList){
    // A cropped archival photo needs its original aspect ratio. Restore
    // the normal viewport before the next uncalibrated street camera.
    const height=c.viewportHeight??680,width=c.viewportWidth??1120
    if(page.viewportSize().height!==height||page.viewportSize().width!==width)
      await page.setViewportSize({width,height})
    const start=await page.evaluate(c=>{
      const {sky,jump,city,stats}=sim
      document.body.classList.add('clean')
      sky.weather=c.weather??'Clear';sky.quality=c.quality??1;sky.hour=c.hour??14;sky.set()
      jump({...city.places[0],p:[c.x,c.z],target:[c.x+Math.sin(c.yaw),c.z-Math.cos(c.yaw)]},c)
      return stats.frames
    },c)
    await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,start)
    await page.waitForFunction(f=>sim.stats.frames>f+4&&!sim.glazing?.busy,await page.evaluate(()=>sim.stats.frames))
    const perf=await page.evaluate(()=>{
      const {player:p,stats,renderer}=sim
      return {x:p.x,z:p.z,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost(),...stats}
    })
    if(!perf.free||perf.lost||Math.hypot(perf.x-c.x,perf.z-c.z)>.001)errors.push(c.id+' obstructed or lost context')
    report.push({id:c.id,...perf})
    await page.screenshot({path:folder+'/'+c.id+'.png'})
    console.log(c.id,perf.free,perf.draws,perf.triangles)
  }
  await writeFile(folder+'/results.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
}finally{
  // The Chrome process belongs only to this sweep, including failures.
  await browser.close()
}
