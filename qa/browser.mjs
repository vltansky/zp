import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
const file=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const sha256=createHash('sha256').update(await readFile(file)).digest('hex')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const dir='dist/'+(process.argv[2]||'review')
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.text().slice(0,2000));if(m.type()==='error')errors.push(m.text())}})
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)})
  await mkdir(dir,{recursive:true})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>2,undefined,{timeout:30000})
  const ids=process.argv.length>3?process.argv.slice(3):await page.evaluate(()=>sim.city.places.map(p=>p.id))
  const results=[]
  for(const id of ids){
    const f=await page.evaluate(id=>{const p=sim.city.places.find(p=>p.id===id);sim.jump(p);return sim.stats.frames},id)
    await page.waitForFunction(f=>sim.district.queue.length===0&&sim.stats.frames>f+3,f,{timeout:60000})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
    const status=await page.evaluate(()=>{const {x,z,y,yaw,pitch}=sim.player;return {x,z,y,yaw,pitch,...sim.stats,free:sim.player.free(x,z),pages:sim.district.pages.size,mem:sim.renderer.info.memory}})
    console.log(id,status)
    results.push({id,...status})
    await page.screenshot({path:dir+'/'+id+'.png',timeout:30000})
  }
  await writeFile(dir+'/poses.json',JSON.stringify({sha256,results,errors},null,2))
  if(errors.length||results.some(r=>!r.free))process.exitCode=1
}finally{await browser.close()}
