import {visitPlace} from './placeMenu.mjs'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const game=new URL('../dist/Zaporizhzhia.html',import.meta.url)
const validation=new URL('../dist/validation/',import.meta.url)
const digest=async()=>createHash('sha256').update(await readFile(game)).digest('hex')
const errors=[],views=[]
const report={sha256:await digest(),views,errors}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
try{
  report.browser=browser.version()
  const page=await browser.newPage({viewport:{width:1120,height:700}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,720))})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Unexpected network request')})
  await page.goto(game.href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>3&&!sim.district.queue.length)
  for(const [name,x,z] of [['Лоза',-.13,-153.11],['Бордові двері',-6.225,-136.76],['Подвір’я будинку 4А',-58.92,-154.76]]){
    await visitPlace(page,name)
    const frame=await page.evaluate(()=>sim.stats.frames)
    // Wait for both streamed obstacles and view-dependent glass to settle.
    await page.waitForFunction(f=>sim.stats.frames>f+4&&!sim.district.queue.length,frame)
    const data=await page.evaluate(()=>{
      const {player:p,stats,district,cam,renderer}=sim
      return {x:p.x,z:p.z,y:p.y,drive:p.drive,free:p.free(p.x,p.z),yaw:p.yaw,pitch:p.pitch,
        fov:cam.fov,draws:stats.draws,triangles:stats.triangles,tiles:district.pages.size,lost:renderer.getContext().isContextLost()}
    })
    const error=Math.hypot(data.x-x,data.z-z)
    views.push({name,target:[x,z],error,...data})
    if(!(error<=.02&&data.free&&!data.drive&&!data.lost&&data.triangles>0))errors.push(name+' did not reach the expected clear pedestrian view')
  }
  const route=await page.evaluate(async()=>{
    const {world,district,player:p,sky,stats,renderer,ui}=sim
    // Own the physics clock only during replays. Keep the renderer and actual
    // district blockers live, including between the outward and return legs.
    ui.paused=true
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
    const pos=()=>[p.x,p.z]
    const render=async()=>{
      district.update(p.x,p.z,p.yaw,sky.quality)
      district.load(Infinity)
      await new Promise(resolve=>requestAnimationFrame(resolve))
    }
    async function start(point,target){
      sim.jump({...sim.city.places[0],p:point,target})
      await render()
      return distance(pos(),point)<.01&&p.free(p.x,p.z)
    }
    const doors=[],a=[-44.178,-188.175],b=[-95.415,-124.822]
    const len=distance(a,b),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    const firstFrame=stats.frames
    for(const target of [[-41.454,-159.9775],[-50.9132,-148.2815],[-60.668,-136.22]]){
      const point=[target[0]-v*19,target[1]+u*19]
      const ready=await start(point,target)
      const row={target,start:point,ready}
      doors.push(row)
      if(!ready)continue
      let steps=0,peak=0,stalled=0
      while(steps<780&&stalled<5){
        const prev=pos()
        p.tick(1/60,1,0,false,false,false)
        steps++
        peak=Math.max(peak,Math.abs(p.y-world.ground(p.x,p.z)))
        stalled=distance(prev,pos())<.0001?stalled+1:0
        if(steps%120===0)await render()
      }
      await render()
      Object.assign(row,{atDoor:pos(),walkTicks:steps,clearance:distance(pos(),target),maxGroundError:peak,
        free:p.free(p.x,p.z),blocked:!p.free(...target),travel:distance(pos(),point)})
      let back=0
      while(distance(pos(),point)>.04&&back<780){
        p.tick(1/60,-1,0,false,false,false)
        if(++back%120===0)await render()
      }
      Object.assign(row,{returnTicks:back,returned:pos(),returnError:distance(pos(),point),returnFree:p.free(p.x,p.z)})
    }
    const at=m=>[a[0]+u*m,a[1]+v*m]
    const car={a,b,length:len,checks:0,blocked:[],maxRoadOffset:0,trace:[]}
    const yaw=Math.atan2(u,-v)
    const startAt=at(5)
    car.ready=await start(startAt,b)
    const samples=Math.ceil(len/.2)
    for(let i=0;i<=samples;i++){
      const m=len*i/samples
      const [x,z]=at(m)
      const nearest=world.street(x,z,false,true)
      car.maxRoadOffset=Math.max(car.maxRoadOffset,nearest.d)
      if(!p.free(x,z,true,yaw))car.blocked.push({m,x,z})
      car.checks++
    }
    // A stale bundle can still expose a parallel road. Never drive that road
    // or allow the mode switch to snap the car onto the crossing at the end.
    car.way=world.street(...at(len/2),false,true).edge?.r.id
    if(car.ready&&car.way===-164372305&&car.maxRoadOffset<.05&&!car.blocked.length&&p.toggle()&&p.drive){
      car.start=pos()
      car.peakSpeed=0
      car.maxLateralError=0
      car.ticks=0
      let stalled=0
      const progress=()=>(p.x-a[0])*u+(p.z-a[1])*v
      while(progress()<len-2&&stalled<8&&car.ticks<1800){
        const prev=pos()
        p.tick(1/60,p.speed<5?1:0,0,false,false,false)
        car.ticks++
        car.peakSpeed=Math.max(car.peakSpeed,p.speed)
        car.maxLateralError=Math.max(car.maxLateralError,distance(pos(),at(progress())))
        stalled=distance(prev,pos())<.0001?stalled+1:0
        if(car.ticks%90===0){
          await render()
          car.trace.push({p:pos(),speed:p.speed,frame:stats.frames,tiles:district.pages.size})
        }
      }
      for(let i=0;i<90;i++)p.tick(1/60,0,0,false,true,false)
      await render()
      Object.assign(car,{end:pos(),endDistance:distance(pos(),b),metres:progress()-5,
        free:p.free(p.x,p.z),speed:p.speed,parked:p.toggle()&&!p.drive&&p.free(p.x,p.z)})
    }
    const lane=world.city.roads.find(r=>r.id===1451573413)
    const [top,bottom]=lane.p
    await start(top,bottom)
    const angle=Math.atan2(bottom[0]-top[0],top[1]-bottom[1])
    const school={checks:0,blocked:[],offset:[],width:lane.w}
    const count=Math.ceil(distance(top,bottom)/.2)
    for(let j=15;j<count-8;j++){
      const t=j/count,x=top[0]*(1-t)+bottom[0]*t,z=top[1]*(1-t)+bottom[1]*t
      const d=(x+2.89)*.78119+(z+114.88)*.62429
      school.offset.push(d)
      for(const side of [0,.71,-.71]){
        const u=x+side*Math.cos(angle),v=z+side*Math.sin(angle)
        if(!p.free(u,v,true,angle))school.blocked.push([u,v])
        school.checks++
      }
    }
    school.offset=[Math.min(...school.offset),Math.max(...school.offset)]
    return {doors,car,school,renderedFrames:stats.frames-firstFrame,lost:renderer.getContext().isContextLost()}
  })
  Object.assign(report,route)
  for(const [i,d] of route.doors.entries()){
    if(!d.ready||!d.free||!d.returnFree||!d.blocked||d.returnError>.05||d.clearance<.32||d.clearance>.43||d.maxGroundError>.04)
      errors.push('4A entrance '+(i+1)+' failed the approach or return')
  }
  const lane=route.school
  if(lane.blocked.length||lane.offset[0]<5.08||lane.offset[1]>8.08)errors.push('School lane '+JSON.stringify([lane.blocked.length,lane.blocked.slice(0,2),lane.offset]))
  const c=route.car
  if(!(c.ready&&!c.blocked.length&&c.free&&c.parked&&Math.abs(c.speed)<.01&&c.metres>=73&&c.endDistance<=2.6&&c.maxLateralError<=1.2&&c.maxRoadOffset<.05))
    errors.push('4A service lane failed the drivable centreline, approach or braking check')
  if(route.lost||!route.renderedFrames)errors.push('Rendering interrupted during replay')
  console.log(JSON.stringify({views,doors:route.doors,car:{...c,trace:c.trace.length,blocked:c.blocked.length}}))
}catch(e){errors.push(e.message)}
finally{
  await browser.close()
  if(await digest()!==report.sha256)errors.push('Game bundle changed during check')
  if(errors.length){console.error(errors);process.exitCode=1}
  await mkdir(validation,{recursive:true})
  await writeFile(new URL('dvir.json',validation),JSON.stringify(report,null,2)+'\n')
}
