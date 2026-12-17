import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import views from './prospectViews.json' with {type:'json'}

const [folder,file='dist/Zaporizhzhia.html']=process.argv.slice(2)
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
  for(const id of ['park','works','office','station','square','belfort','c10814902879']){
    const pose=views.find(v=>v.id===id)
    const run=await page.evaluate(({x,z})=>{
      const {world,player:p,jump,city,stats}=sim
      // Find a straight run beside the camera. Drive through player physics
      // in fixed steps to keep distance independent of the GPU frame rate.
      const edges=world.near(x,z).edges.filter(e=>e.len>47&&e.r.w>=5&&['primary','secondary','tertiary','residential','unclassified'].includes(e.r.type))
      const score=e=>Math.hypot(x-(e.a[0]+e.b[0])/2,z-(e.a[1]+e.b[1])/2)
      for(const e of edges.sort((a,b)=>score(a)-score(b))){
        const dx=(e.b[0]-e.a[0])/e.len,dz=(e.b[1]-e.a[1])/e.len
        const start=[e.a[0]+dx*9,e.a[1]+dz*9]
        jump({...city.places[0],p:start,target:e.b})
        if(!p.toggle()||!p.drive)continue
        const from=[p.x,p.z]
        let metres=0
        for(let i=0;i<420&&metres<27;i++){
          p.tick(1/60,1,0,false,false,false)
          metres=Math.hypot(p.x-from[0],p.z-from[1])
        }
        p.speed=p.side=0
        return {road:e.r.name,way:e.r.id,metres,free:p.free(p.x,p.z),frame:stats.frames}
      }
    },pose)
    assert.ok(run,id)
    await page.waitForFunction(f=>sim.stats.frames>f+5&&!sim.district.queue.length,run.frame)
    await page.screenshot({path:folder+'/'+id+'.png'})
    report.push({id,...run})
    console.log(id,run.road,run.metres,run.free)
    if(!run.free||run.metres<26)errors.push(id+' obstructed')
  }
  await writeFile(folder+'/drive.json',JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
