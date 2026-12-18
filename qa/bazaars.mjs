import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// Fixed market views at street level and from above. Photo mode holds the
// lens while the player stands at the nearest free point.
// node qa/bazaars.mjs OUTPUT_DIR PREFIX [ids...]; GAME=path overrides the build.
const [out='dist/bazaars',prefix='view',...only]=process.argv.slice(2)
const views=JSON.parse(await readFile(new URL('bazaarViews.json',import.meta.url),'utf8')).filter(v=>!only.length||only.includes(v.id))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const errors=[],results=[]
try{
  await mkdir(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:1100,height:680},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
  await page.goto(pathToFileURL(resolve(process.env.GAME??'dist/Zaporizhzhia.html')).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>2,undefined,{timeout:120000})
  await page.addStyleTag({content:'#ui,#photoPanel,.toast{display:none!important}'})
  for(const v of views){
    await page.evaluate(({id,from:[x,z,h],at:[tx,tz,th]})=>{
      const {jump,sky,ui,cam,world,stats}=sim
      if(ui.photo.active)ui.photo.toggle()
      // The player stands behind the lens and stays out of frame.
      const yaw=Math.atan2(tx-x,z-tz),bx=x-Math.sin(yaw)*8,bz=z+Math.cos(yaw)*8
      jump({id:'bazaar-'+id,name:id,p:[bx,bz],target:[x,z]},{yaw,pitch:0,fov:55})
      ui.photo.toggle()
      // Photo mode still draws the player's own figure at the lens.
      sim.walker.body.scale.setScalar(0)
      sky.hour=11.5;sky.weather='Clear';sky.quality=1;sky.set()
      const y=world.ground(x,z)+h
      cam.position.set(x,y,z)
      ui.photo.yaw=yaw
      ui.photo.pitch=Math.atan2(world.ground(tx,tz)+th-y,Math.hypot(tx-x,tz-z))
      cam.fov=55;cam.updateProjectionMatrix()
      return stats.frames
    },v)
    // Software GL draws a few frames per second, too slow for the
    // frame budget to drain the queue. Build the whole view directly.
    for(let pass=0;pass<2;pass++){
      await page.waitForFunction(f=>sim.stats.frames>f+2,await page.evaluate(()=>sim.stats.frames),{timeout:60000})
      await page.evaluate(()=>{const {district,cam,ui,sky}=sim;district.update(cam.position.x,cam.position.z,ui.photo.yaw,sky.quality);district.load(Infinity)})
    }
    await page.waitForFunction(n=>sim.stats.frames>=n+4,await page.evaluate(()=>sim.stats.frames),{timeout:60000})
    const stats=await page.evaluate(()=>({draws:sim.stats.draws,triangles:sim.stats.triangles,programs:sim.renderer.info.programs?.length,lost:sim.renderer.getContext().isContextLost()}))
    await page.screenshot({path:`${out}/${prefix}-${v.id}.png`,timeout:180000})
    results.push({id:v.id,...stats})
    console.log(v.id,stats)
  }
}finally{
  await writeFile(`${out}/${prefix}-results.json`,JSON.stringify({results,errors},null,2))
  await browser.close()
}
console.log('errors',errors.length,errors.slice(0,5))
if(errors.length)process.exitCode=1
