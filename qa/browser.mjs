import {createHash} from 'node:crypto'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {withBrowser,openGame,freshStandalone,jumpTo,shot} from './harness.mjs'
// Rebuild before hashing so poses.json names the bundle that was photographed.
const file=await freshStandalone()
const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
const dir='dist/'+(process.argv[2]||'review')
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{noRaster:'runner',file,query:'qa',viewport:{width:1280,height:800},console:true,log:true,timeout:30000})
  await mkdir(dir,{recursive:true})
  const ids=process.argv.length>3?process.argv.slice(3):await page.evaluate(()=>sim.city.places.map(p=>p.id))
  const results=[]
  for(const id of ids){
    await jumpTo(page,id,undefined,{frames:3,glazing:false})
    const status=await page.evaluate(()=>{const {x,z,y,yaw,pitch}=sim.player;return {x,z,y,yaw,pitch,...sim.stats,free:sim.player.free(x,z),pages:sim.district.pages.size,mem:sim.renderer.info.memory}})
    console.log(id,status)
    results.push({id,...status})
    await shot(page,dir,id)
  }
  await writeFile(dir+'/poses.json',JSON.stringify({sha256,results,errors},null,2))
  if(errors.length||results.some(r=>!r.free))process.exitCode=1
})
