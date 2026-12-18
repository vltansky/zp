import {surveyRun} from './surveyEdge.ts'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import views from './prospectViews.json' with {type:'json'}

const [folder,file='dist/Zaporizhzhia.html',queue]=process.argv.slice(2)
assert.ok(folder)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[],report=[]
try{
  const page=await browser.newPage({viewport:{width:1120,height:680}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
  await page.goto(pathToFileURL(file).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const stops=queue?JSON.parse(await readFile(queue,'utf8')):
    ['fair','rifles','park','works','office','station','square','belfort','c10814902879'].map(id=>views.find(v=>v.id===id))
  assert.ok(Array.isArray(stops)&&stops.length)
  for(const pose of stops){
    const {id,x,z}=pose
    assert.ok(/^[a-z0-9-]+$/i.test(id)&&Number.isFinite(x)&&Number.isFinite(z))
    const run=await page.evaluate(({x,z,follow,run:{distance,margin,minimum}})=>{
      const {world,player:p,jump,city,stats}=sim
      // Find a straight run beside the camera. Drive through player physics
      // in fixed steps to keep distance independent of the GPU frame rate.
      const edges=world.near(x,z).edges.filter(e=>(e.len>47||follow&&e.len>=minimum)&&e.r.w>=5&&['primary','secondary','tertiary','residential','unclassified'].includes(e.r.type))
      // Keep the original nine camera runs fixed for image comparisons.
      // On a survey, finish the 27 m drive as close as possible to the anchor.
      const along=e=>{
        const projection=((x-e.a[0])*(e.b[0]-e.a[0])+(z-e.a[1])*(e.b[1]-e.a[1]))/e.len
        return Math.min(e.len-margin,Math.max(distance+margin,projection))
      }
      const score=e=>{
        const t=follow?along(e)/e.len:.5
        return Math.hypot(x-e.a[0]-t*(e.b[0]-e.a[0]),z-e.a[1]-t*(e.b[1]-e.a[1]))
      }
      // Preserve existing comparisons. Only use shorter approaches if a
      // conventional long segment cannot be driven in this cell.
      for(const e of edges.sort((a,b)=>Number(a.len<=47)-Number(b.len<=47)||score(a)-score(b))){
        const dx=(e.b[0]-e.a[0])/e.len,dz=(e.b[1]-e.a[1])/e.len
        const offset=follow?along(e)-distance:margin
        const start=[e.a[0]+dx*offset,e.a[1]+dz*offset]
        jump({...city.places[0],p:start,target:e.b})
        if(!p.toggle()||!p.drive)continue
        const from=[p.x,p.z]
        let metres=0
        for(let i=0;i<420&&metres<distance;i++){
          p.tick(1/60,1,0,false,false,false)
          metres=Math.hypot(p.x-from[0],p.z-from[1])
        }
        p.speed=p.side=0
        return {start,anchorDistance:Math.hypot(x-p.x,z-p.z),road:e.r.name,way:e.r.id,metres,free:p.free(p.x,p.z),frame:stats.frames}
      }
    },{x,z,follow:Boolean(queue),run:surveyRun})
    // A garden may have no drivable road in this tile. Keep it in the
    // findings for a walking inspection and finish the remaining routes.
    if(queue&&!run){
      report.push({id,name:pose.name,x,z,walkOnly:true})
      console.log(id,pose.name,'Нет подходящего участка в ячейке')
      continue
    }
    assert.ok(run,id)
    await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,run.frame)
    await page.screenshot({path:folder+'/'+id+'.png'})
    // Project a standing person's height only after the camera settles.
    // A point inside the frustum may still be hidden behind a building.
    const inFrame=await page.evaluate(([x,z])=>{
      const {cam,world}=sim
      const point=cam.position.clone().set(x,world.ground(x,z)+1.5,z).project(cam)
      return [point.x,point.y,point.z].every(v=>Math.abs(v)<=1)
    },[x,z])
    report.push({id,name:pose.name,x,z,...run,inFrame})
    console.log(id,run.road,run.metres,run.free)
    if(!run.free||run.metres<26)errors.push(id+' obstructed')
  }
  const bounds=await page.evaluate(()=>sim.city.bounds)
  await writeFile(folder+'/drive.json',JSON.stringify({report,errors,bounds},null,2))
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
