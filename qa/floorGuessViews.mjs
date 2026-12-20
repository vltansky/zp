import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {withBrowser,openGame} from './harness.mjs'

// Fixed views over the footprints whose drawn storeys come from neighbour
// guesses (src/floorGuess.ts). Same lens, hour and weather on every build.
// node qa/floorGuessViews.mjs OUTPUT_DIR PREFIX [ids...]; GAME=path overrides the build.
const [out='dist/floorGuessViews',prefix='view',...only]=process.argv.slice(2)
const views=JSON.parse(await readFile(new URL('floorGuessViews.json',import.meta.url),'utf8')).filter(v=>!only.length||only.includes(v.id))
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
      const yaw=Math.atan2(tx-x,z-tz),bx=x-Math.sin(yaw)*8,bz=z+Math.cos(yaw)*8
      jump({id:'floors-'+id,name:id,current:'',note:'',p:[bx,bz],target:[x,z]},{yaw,pitch:0,fov:60})
      ui.photo.toggle()
      sim.walker.body.scale.setScalar(0)
      sky.hour=14;sky.weather='Clear';sky.quality=1;sky.set()
      const y=world.ground(x,z)+h
      cam.position.set(x,y,z)
      ui.photo.yaw=yaw
      ui.photo.pitch=Math.atan2(world.ground(tx,tz)+th-y,Math.hypot(tx-x,tz-z))
      cam.fov=60;cam.updateProjectionMatrix()
    },v)
    // Software GL is too slow for the frame budget to drain the queue. Build the view directly.
    for(let pass=0;pass<2;pass++){
      await page.waitForFunction(f=>sim.stats.frames>f+2,await page.evaluate(()=>sim.stats.frames),{timeout:60000})
      await page.evaluate(()=>{const {district,cam,ui,sky}=sim;district.update(cam.position.x,cam.position.z,ui.photo.yaw,sky.quality);district.load(Infinity)})
    }
    await page.waitForFunction(n=>sim.stats.frames>=n+4,await page.evaluate(()=>sim.stats.frames),{timeout:60000})
    const stats=await page.evaluate(()=>({draws:sim.stats.draws,triangles:sim.stats.triangles}))
    await page.screenshot({path:`${out}/${prefix}-${v.id}.png`,timeout:180000})
    results.push({id:v.id,...stats})
    console.log(v.id,stats)
  }
})}finally{
  await writeFile(`${out}/${prefix}-results.json`,JSON.stringify({results,errors},null,2))
}
console.log('errors',errors.length,errors.slice(0,5))
if(errors.length)process.exitCode=1
