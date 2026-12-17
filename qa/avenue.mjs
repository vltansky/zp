import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
const run=process.argv.slice(2).find(arg=>!arg.startsWith("--"))??'repeat'
assert.ok(/^[a-z0-9-]+$/.test(run)&&!['before','after'].includes(run),'Use a fresh run name')
const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const load=async file=>JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'))
const local=new Set(['second','left','view2019','four-yard','patriot-close','patriot-yard','slab-east','slab-entry','corner-up','front',
  'four-back','school','route-kiosk','route-approach','spire-fit','april','both'])
const courtyard=new Set(['second','view2019','left','slab-entry','patriot-yard','four-yard','corner-up'])
const views=process.argv.includes('--pravdy')
  ? [{...(await load('./cameras.json')).find(v=>v.id==='home'),hour:9.5},
      ...(await load('./quarterViews.json')).filter(v=>courtyard.has(v.id)),
      {...(await load('./bondViews.json')).find(v=>v.id==='ukr8-0'),width:1280,height:720}]
  : process.argv.includes('--district')
  ? [...(await load('./quarterViews.json')).filter(v=>local.has(v.id)),
      ...await load('./footballViews.json'),...await load('./cultureViews.json')]
  : process.argv.includes('--monuments')
  ? await load('./monumentViews.json')
  : await load('./avenue.json')
const sha256=createHash('sha256').update(await readFile(game)).digest('hex')
const dir=new URL('../dist/'+run+'/',import.meta.url)
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
// Stable photo-fit and street-view poses stay separate from the reviewed game camera.

const records=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.goto(game.href+'?qa&reference')
 await page.waitForFunction(()=>window.sim?.stats.frames>2)
 // Only freeze the wave shader for repeatable stills. In particular
 // small amounts of the water mask reach the edge of the fountain apron.
 await page.evaluate(()=>{
   const frame=sim.sky.frame.bind(sim.sky)
   sim.sky.frame=(position,_seconds,...state)=>frame(position,12,...state)
 })
 for(const {id,x,z,yaw,pitch,hour,fov,width,height,weather='Clear',eyeHeight=1.64} of views) {

   await page.setViewportSize({width,height})
   const n=await page.evaluate(args=>{
     const {player:p,sky,stats,world,cam,resize}=sim
     document.body.classList.toggle('clean',args.id!=='opening')
     sky.hour=args.hour;sky.weather=args.weather;sky.set()
     cam.fov=args.fov;resize()
     // Keep the player's eye and collision unmodified in the game. The low
     // news camera is an offset in the paused test harness only.
     sim.ui.paused=args.eyeHeight!==1.64
     Object.assign(p,{x:args.x,z:args.z,y:world.ground(args.x,args.z)+(args.eyeHeight-1.64),yaw:args.yaw,pitch:args.pitch})
     return stats.frames
   },{id,x,z,yaw,pitch,hour,fov,weather,eyeHeight})
   // The three local cube cameras refresh one per frame only after streaming
   // has settled. Capturing on the last streaming frame can miss reflections.
   await page.waitForFunction(n=>sim.stats.frames>n+2&&!sim.district.queue.length,n)
   await page.waitForFunction(n=>sim.stats.frames>=n+4,await page.evaluate(()=>sim.stats.frames))
   const status=await page.evaluate(()=>{
      const p=sim.player
      return {live:[p.x,p.z,p.yaw,p.pitch,sim.cam.fov],free:p.free(p.x,p.z),eye:sim.cam.position.y,draws:sim.stats.draws,triangles:sim.stats.triangles,lost:sim.renderer.getContext().isContextLost()}
   })
   assert.ok(Number.isFinite(status.eye),id+' invalid camera height')
   await page.screenshot({path:fileURLToPath(new URL(id+'.png',dir))})
   if([x,z,yaw,pitch,fov].some((v,i)=>Math.abs(v-status.live[i])>.0001))errors.push(id+' camera moved')
   if(!status.free||status.lost)errors.push(id+' camera obstructed')
   console.log(id,status.free,status.draws,status.triangles)
   records.push({id,x,z,yaw,pitch,hour,fov,width,height,weather,eyeHeight,...status})
 }
 await writeFile(new URL('angles.json',dir),JSON.stringify({sha256,records,errors},null,2)+'\n')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
