import {visitPlace} from './placeMenu.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {readFile,mkdir,writeFile} from 'node:fs/promises'

const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const dir=new URL('../dist/traversal/',import.meta.url)
await mkdir(dir,{recursive:true})
const hash=async()=>createHash('sha256').update(await readFile(game)).digest('hex')
const sha256=await hash()
const errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await browser.newPage({viewport:{width:1100,height:720}})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const report={sha256,browser:browser.version(),errors}
try{
  // This centreline replay advances only the player while UI time is
  // paused. Keep static clearance independent of frozen traffic. The live
  // driving and shared-clock collision sweep run in qa/traffic.mjs.
  await page.goto(game.href+'?qa&traffic=off')
  await page.waitForFunction(()=>window.sim?.stats.frames>3&&sim.district.queue.length===0)
  assert.equal(await page.evaluate(()=>sim.ui.traffic),false)
  report.spawn=await page.evaluate(()=>[sim.player.x,sim.player.z])
  const [hx,hz]=await page.evaluate(()=>sim.city.places.find(p=>p.id==='april').p)
  if(Math.hypot(report.spawn[0]-hx,report.spawn[1]-hz)>4)throw Error('Initial spawn was outside Poliak Square')
  // The longitudinal drive still begins at Pravdy, including both
  // residential turns. Check the new opening independently above.
  await visitPlace(page)
  await page.waitForFunction(()=>!sim.player.drive&&!sim.district.queue.length)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>sim.player.drive&&Math.hypot(sim.player.x-36,sim.player.z+166.5)<4)
  const route=await page.evaluate(async(scan)=>{
    const {player:p,city,district,world,sky,stats}=window.sim
    if(!p.drive)throw Error('The game did not start in the car')
    const ids=[488555843,160348224,213514944,1388433375,176305112,379527274,379527270,1300740703,
      1300740705,163094766,163086995,808727819,362234210,23549668,23549669,57035332,57035336,
      362227739,162950940,163094769,23566460,379531898,477470208,1442596891,1442596890,723264320,
      29498195,504984636,1082859189,542262042,542262041,195056874,23583427,23583426,23566461,199623510]
    // Start at the car's actual position. The first two turns use only the
    // part of each residential way between our address and the main avenue.
    const roads=new Map(city.roads.map(r=>[r.id,r]))
    const points=[[p.x,p.z],roads.get(31960621).p[0],roads.get(36577543).p[0]]
    const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
    for(const id of ids){
      const road=roads.get(id)
      if(dist(points.at(-1),road.p[0])>.1)throw Error('Broken road sequence at '+id)
      points.push(...road.p.slice(1))
    }
    points.splice(-2)
    let total=0
    const at=points.map((q,i)=>total+=i?dist(q,points[i-1]):0)
    const turns=at.filter((d,i)=>{
      if(i===0||i===at.length-1)return false
      const [a,b,c]=points.slice(i-1,i+2)
      return ((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(dist(a,b)*dist(b,c))<.86
    })
    const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
    const cl=(x,l,h)=>Math.max(l,Math.min(h,x))
    function pos(d){
      let n=1
      while(n<points.length-1&&at[n]<d)n++
      const a=points[n-1],b=points[n],f=cl((d-at[n-1])/(at[n]-at[n-1]),0,1)
      return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
    }
    if(scan){
      const contacts=[],tiles=new Set()
      let checks=0
      for(let offset=0;offset<total;offset+=60){
        const [x,z]=pos(offset),[a,b]=pos(offset+1)
        district.update(x,z,Math.atan2(a-x,z-b),sky.quality)
        district.load(Infinity)
        for(const [k,cell] of district.pages)if(cell.lod===0)tiles.add(k)
        for(let d=offset;d<Math.min(offset+60,total);d+=.5){
          const [u,v]=pos(d),[a,b]=pos(d+.1)
          checks++
          const yaw=Math.atan2(a-u,v-b)
          if(p.free(u,v,true,yaw))continue
          const prev=contacts.at(-1)
          if(prev && d-prev.until<4){prev.until=d;continue}
          const nearby=[...district.pages.values()].flatMap(cell=>cell.blocks.filter(([x,z])=>Math.hypot(u-x,v-z)<4))
          const street=world.street(u,v,true,true).edge?.r
          contacts.push({d,until:d,u,v,street:street?.name,way:street?.id,nearby})
        }
      }
      return {total,checks,contacts,tiles:tiles.size}
    }
    // The replay owns the fixed simulation clock. Keep rendering, lighting and
    // page loading live without applying extra neutral inputs on display frames.
    sim.ui.paused=true
    const trace=[],frames=[],loaded=new Set(),shots=[]
    let progress=0,index=1,stuck=0,ticks=0,last=-100,lastShot=-800,peak=0,worst=0,grade=0,issue=null
    const pose=()=>({x:p.x,z:p.z,y:p.y,yaw:p.yaw,speed:p.speed,metres:progress,frame:stats.frames,
      activePages:district.pages.size,street:world.street(p.x,p.z,true,true).edge?.r.name})
    const start=pose()
    while(progress<total-1.7&&ticks<95000){
      let nearest=Infinity
      const old=index
      for(let i=old;i<Math.min(old+6,points.length);i++){
        const a=points[i-1],b=points[i],len=at[i]-at[i-1]
        const t=cl(((p.x-a[0])*(b[0]-a[0])+(p.z-a[1])*(b[1]-a[1]))/len**2,0,1)
        const d=Math.hypot(a[0]+(b[0]-a[0])*t-p.x,a[1]+(b[1]-a[1])*t-p.z)
        if(d<nearest){nearest=d;index=i;progress=at[i-1]+t*len}
      }
      worst=Math.max(worst,nearest)
      if(nearest>6||stuck>60){
        issue={reason:nearest>6?'left road':'stopped',...pose(),nearest,next:points[index],
          nearby:[...district.pages.values()].flatMap(b=>b.blocks.filter(([x,z])=>Math.hypot(p.x-x,p.z-z)<6))}
        break
      }
      // Flush the real streaming queue at intervals shorter than a tile. Let
      // the normal game render between intervals, without changing speed or pose.
      if(progress-last>=48){
        district.update(p.x,p.z,p.yaw,sky.quality)
        district.load(Infinity)
        for(const [k,cell] of district.pages)if(cell.lod===0)loaded.add(k)
        last=progress
        trace.push(pose())
        await new Promise(r=>requestAnimationFrame(r))
        if(progress-lastShot>=720){
          frames.push({...pose(),triangles:stats.triangles})
          if([0,1,2,5,8,11,13].includes(frames.length-1)){
            const png=sim.renderer.domElement.toDataURL('image/png')
            shots.push([Math.round(progress),png.slice(png.indexOf(',')+1)])
          }
          lastShot=progress
        }
      }
      const corner=turns.some(d=>d-progress<42&&d>progress-10)
      const desired=corner?3.5:progress>total-800?8:15
      const [x,z]=pos(progress+(corner?5.4:Math.max(6,p.speed*.7)))
      const heading=angle(Math.atan2(x-p.x,p.z-z)-p.yaw)
      const steer=Math.atan2(5.12*Math.sin(heading),Math.hypot(x-p.x,z-p.z))
      const input=cl(steer*(1+.009*p.speed**2)/.57,-1,1)
      const before=[p.x,p.z],h=p.y
      p.tick(1/60,p.speed<desired?1:0,input,false,p.speed>desired+1,false)
      const travel=dist(before,[p.x,p.z])
      grade=Math.max(grade,Math.abs(h-p.y))
      stuck=travel<.0001?stuck+1:0
      peak=Math.max(peak,p.speed)
      ticks++
    }
    if(ticks>=95000)issue={reason:'controller tick limit',...pose()}
    for(let i=0;i<240;i++)p.tick(1/60,0,0,false,true,false)
    district.update(p.x,p.z,p.yaw,sky.quality)
    district.load(Infinity)
    const station=city.places.find(a=>a.id==='station')
    const end=pose()
    return {start,end,total,issue,ticks,peakSpeed:peak,maxLateralError:worst,maxVerticalStep:grade,
      distanceToStationView:dist([p.x,p.z],station.p),nearTiles:loaded.size,frames,trace,shots}
  },process.argv.includes('--scan'))
  if(route.contacts){
    report.scan=route
    console.log(JSON.stringify(route))
    if(route.contacts.length)process.exitCode=1
  }else{
    const {shots,...summary}=route
    report.route=summary
    for(const [metres,image] of shots)await writeFile(new URL('drive-'+metres+'m.png',dir),Buffer.from(image,'base64'))
    await page.waitForFunction(()=>sim.district.queue.length===0)
    await page.screenshot({path:new URL('end.png',dir).pathname})
    console.log(JSON.stringify({...summary,trace:summary.trace.length,frames:summary.frames.length}))
    if(summary.issue||summary.distanceToStationView>115||summary.maxVerticalStep>.125)process.exitCode=1
  }
}catch(e){errors.push(e.message);console.error(e)}
finally{
  if(sha256!==await hash())errors.push('Game bundle changed during replay')
  if(errors.length){console.error(errors);process.exitCode=1}
  await writeFile(new URL(process.argv.includes('--scan')?'scan.json':'route.json',dir),JSON.stringify(report,null,2))
  await browser.close()
}
