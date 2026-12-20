import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

// Fixed views of the Sotsmisto places (round house, Druzhnyi twins,
// Metalurhiv 1 tower) in December overcast light, with draw counts per view.
// Each place gets a close view, an extra angle and one far LOD view.
// node qa/sotsmisto.mjs OUTPUT_DIR [ids...]; GAME=path overrides the build.
const [out='dist/qa/sotsmisto',...only]=process.argv.slice(2)
const views=JSON.parse(await readFile(new URL('sotsmistoViews.json',import.meta.url),'utf8')).filter(v=>!only.length||only.includes(v.id))
let errors=[]
const results=[]
try{await withBrowser(async browser=>{
  await mkdir(out,{recursive:true})
  const game=await openGame(browser,{file:process.env.GAME,viewport:{width:1100,height:680},deviceScaleFactor:1,console:true,timeout:120000})
  const {page}=game
  errors=game.errors
  await page.addStyleTag({content:'#ui,#photoPanel,.toast{display:none!important}'})
  for(const v of views){
    await page.evaluate(({id,from:[x,z,h],at:[tx,tz,th]})=>{
      const {jump,sky,ui,cam,world}=sim
      if(ui.photo.active)ui.photo.toggle()
      // The player stands behind the lens and stays out of frame.
      const yaw=Math.atan2(tx-x,z-tz),bx=x-Math.sin(yaw)*8,bz=z+Math.cos(yaw)*8
      jump({id:'sotsmisto-'+id,name:id,p:[bx,bz],target:[x,z]},{yaw,pitch:0,fov:55})
      ui.photo.toggle()
      sim.walker.body.scale.setScalar(0)
      sky.hour=13;sky.weather='Overcast';sky.quality=1;sky.set()
      const y=world.ground(x,z)+h
      cam.position.set(x,y,z)
      ui.photo.yaw=yaw
      ui.photo.pitch=Math.atan2(world.ground(tx,tz)+th-y,Math.hypot(tx-x,tz-z))
      cam.fov=55;cam.updateProjectionMatrix()
    },v)
    // Software GL is too slow for the frame budget to drain streaming; load the view directly.
    for(let pass=0;pass<2;pass++){
      await page.waitForFunction(f=>sim.stats.frames>f+2,await page.evaluate(()=>sim.stats.frames),{timeout:60000})
      await page.evaluate(()=>{const {district,cam,ui,sky}=sim;district.update(cam.position.x,cam.position.z,ui.photo.yaw,sky.quality);district.load(Infinity)})
    }
    await page.waitForFunction(n=>sim.stats.frames>=n+4,await page.evaluate(()=>sim.stats.frames),{timeout:60000})
    const stats=await page.evaluate(()=>({draws:sim.stats.draws,triangles:sim.stats.triangles,programs:sim.renderer.info.programs?.length}))
    await page.screenshot({path:`${out}/${v.id}.png`,timeout:180000})
    results.push({id:v.id,...stats})
    console.log(v.id,JSON.stringify(stats))
  }
})}finally{
  await writeFile(`${out}/results.json`,JSON.stringify({results,errors},null,2))
}
console.log('errors',errors.length,errors.slice(0,5))
if(errors.length)process.exitCode=1
