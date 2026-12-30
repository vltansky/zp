import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {withBrowser,openGame,rendererInfo,freshStandalone} from './harness.mjs'
import {driveGaps} from './driveGaps.mjs'

const out=process.argv[2]??'dist/retinaRecovery'
const baseline=process.argv[3]
const file=baseline??await freshStandalone()
await mkdir(out,{recursive:true})
await withBrowser(async browser=>{
  // Keep production pacing and adaptation. Only expose the simulation.
  const {page,errors}=await openGame(browser,{file,query:'benchmark=qa&menu&season=summer',
    viewport:{width:1440,height:900},deviceScaleFactor:2,offline:true,frames:false,
    setup:async page=>page.setDefaultNavigationTimeout(180000)})
  await page.locator('#playCity').click({timeout:180000})
  const device=await rendererInfo(page)
  console.log(device)
  assert.equal(device.software,false)
  await page.evaluate(()=>{
    const {sky,resize,player,city,jump}=sim
    sky.quality=2;sky.hour=14;sky.weather='Clear';sky.set();resize()
    jump(city.places.find(place=>place.id==='april'))
    if(!player.drive)player.toggle('opening')
  })
  await page.waitForTimeout(6500)
  const rows=await page.evaluate(async()=>{
    const {renderer,player,stats,ui}=sim,rows=[]
    // Check the actual HDR city target. The canvas stays at presentation size.
    let width=0
    const render=renderer.render
    renderer.render=function(scene,camera){
      if(scene===sim.district.scene&&camera===sim.cam)width=renderer.getRenderTarget()?.width??0
      return render.call(this,scene,camera)
    }
    const frame=()=>new Promise(requestAnimationFrame)
    for(let cycle=0;cycle<3;cycle++){
      const start=performance.now()
      do{
        await frame()
        const ms=performance.now(),t=ms-start
        if(t<500)ui.keys.delete('Space')
        else if(t<2300)ui.keys.add('KeyW')
        else{ui.keys.delete('KeyW');ui.keys.add('Space')}
        if(rows.at(-1)?.frame===stats.frames)continue
        rows.push({ms,cycle,t,frame:stats.frames,hidden:document.hidden,paused:ui.paused,
          speed:player.speed,x:player.x,z:player.z,scale:width/1440,width:renderer.domElement.width})
      }while(performance.now()-start<7200)
    }
    ui.keys.delete('Space')
    renderer.render=render
    return rows
  })
  const switches=[]
  for(let i=1;i<rows.length;i++){
    const a=rows[i]
    if(a.scale===rows[i-1].scale)continue
    const first=Math.max(1,i-1)
    const gaps=rows.slice(first,i+12).map((b,j)=>+(b.ms-rows[first+j-1].ms).toFixed(2))
    switches.push({cycle:a.cycle,scale:a.scale,speed:a.speed,at:Math.round(a.t),gaps})
  }
  const cycles=[0,1,2].map(i=>{
    const part=rows.filter(a=>a.cycle===i)
    const stopped=part.find(a=>a.t>2300&&Math.abs(a.speed)<=1)
    const full=stopped&&part.find(a=>a.ms>=stopped.ms&&a.scale===2)
    return {metres:Math.hypot(part.at(-1).x-part[0].x,part.at(-1).z-part[0].z),
      recoveryMs:full?Math.round(full.ms-stopped.ms):null,end:part.at(-1).scale}
  })
  const report={device,cycles,switches,errors,overall:driveGaps(rows)}
  console.log(JSON.stringify(report))
  await writeFile(out+'/frames.json',JSON.stringify({...report,rows}))
  assert.deepEqual(errors,[])
  assert.ok(!report.overall.hiddenMs&&!report.overall.pausedMs)
  if(!baseline){
    assert.ok(rows.every(r=>r.width===2880))
    assert.ok(cycles.every(c=>c.metres>2&&c.end===2&&c.recoveryMs>0&&c.recoveryMs<4000))
    assert.deepEqual(switches.map(s=>s.scale),[1.65,2,1.65,2,1.65,2])
    assert.ok(switches.every(s=>Math.max(...s.gaps)<30),'missed a refresh at a resolution change')
  }
},{throttle:true})
