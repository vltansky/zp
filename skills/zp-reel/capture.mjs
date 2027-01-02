import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {stage,verifyEvents} from './scenarios.mjs'
import {createEncoder} from './encoder.mjs'
import {openGame,withBrowser,rendererInfo,hashStandalone} from '../../qa/harness.mjs'
import {sample} from './plan.mjs'

// This function runs in Chrome. Keep the player close to the shot so the game
// streams the right district even when the nearest menu stop is kilometres away.
export async function start({shot,fps,quality}){
  const {sky,world,cam,player:p,replay,city,ui}=sim
  if(!replay)throw Error('Rebuild the standalone with pnpm standalone for QA replay support')
  const [x,z]=shot.anchor
  const stop=city.places.find(place=>place.id===shot.place)
  const first=shot.path[0]
  const target=first?[first.aim[0],first.aim[2]]:[x,z-1]
  const base=shot.absolute?0:world.height(x,z)
  Object.assign(sky,{hour:shot.hour,weather:shot.weather,quality})
  sky.set()
  sim.resize()
  ui.traffic=shot.traffic
  sim.jump(stop??{id:'reel',name:shot.id,p:[x,z],target})
  if(shot.drive&&!p.drive)p.toggle('opening')
  if(shot.drive&&!p.drive)throw Error('Could not enter vehicle')
  const director=window.zpDirector
  replay.step=1000/fps
  replay.hold=true
  await director?.setup?.(sim,shot)
  replay.applyPose=({pose,index})=>{
    const {eye,aim,car,fov,roll}=pose
    if(car){
      const [cx,cz,yaw]=car
      p.speed=Math.hypot(cx-p.x,cz-p.z)*fps
      p.x=cx;p.z=cz;p.yaw=yaw;p.y=world.ground(cx,cz,p.y)
    }else if(eye&&!shot.native){
      p.x=eye[0];p.z=eye[2];p.y=world.height(p.x,p.z)
      p.yaw=Math.atan2(aim[0]-eye[0],eye[2]-aim[2])
    }
    if(!shot.native){
      const y=car&&!shot.absolute?p.y:base
      cam.position.set(eye[0],y+eye[1],eye[2])
      cam.lookAt(aim[0],y+aim[1],aim[2])
      cam.rotateZ(roll)
      cam.fov=fov
      cam.updateProjectionMatrix()
    }
    director?.frame?.(sim,shot,index,index/Math.max(1,shot.count-1))
  }
}

// Freeze between bounded batches. Canvas readback must happen in the render
// callback, before WebGL discards the drawing buffer.
export function batch({frames,warm,minimum,preview,scenario}){
  const {replay,district,renderer,player}=sim
  return new Promise((resolve,reject)=>{
    const rows=[]
    let n=0,timer,started
    // A storyboard needs the real intervening physics and camera ticks, but
    // only its three thumbnails need scene draws. Never skip draws for video.
    // Keep scene traversal and dynamic uploads, including the tyre ring.
    const sparse=scenario&&preview&&!warm,render=renderer.renderBufferDirect,skip=()=>{}
    const restore=()=>{if(renderer.renderBufferDirect===skip)renderer.renderBufferDirect=render}
    // Watch individual frames. A slow software batch can exceed two minutes.
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(Error('No finished frame in 120 seconds')),120000)}
    function finish(error){
      clearTimeout(timer)
      restore()
      replay.hold=true
      replay.pose=replay.capture=undefined
      if(error)reject(error)
      else resolve(rows)
    }
    replay.pose=()=>{
      if(sparse&&!frames[n].save)renderer.renderBufferDirect=skip
      started=performance.now()
      try{replay.applyPose(frames[warm?0:n])}catch(e){finish(e)}
    }
    replay.capture=canvas=>{
      restore()
      try{
        arm()
        if(warm){
          if(++n%25===0||n===minimum)district.load(Infinity)
          if(n>=minimum&&!district.queue.length&&(!scenario||sim.traffic.cars.length))finish()
          else if(n>=360)finish(Error('District did not settle at the opening pose'))
          return
        }
        const {index,save}=frames[n],{calls,triangles}=renderer.info.render
        if(scenario&&Math.abs(sim.stats.dt-replay.step/1000)>.0001)throw Error('Replay clock drift at frame '+index)
        const [target,other]=replay.targets??[]
        const renderMs=performance.now()-started
        const image=!preview||save?canvas.toDataURL('image/jpeg',.97).split(',')[1]:undefined
        const roll=target?.knock?.rollHit
        const drawn=!sparse||save
        rows.push({index,image,drawn,renderMs,captureMs:performance.now()-started-renderMs,
          calls:drawn?calls:0,triangles:drawn?triangles:0,
          impact:player.impact?.kind==='car',inverted:!!roll?.air&&Math.abs(roll.angle)>=Math.PI,
          secondary:!!(other?.knock?.vx||other?.knock?.vz)})
        if(++n===frames.length)finish()
      }catch(e){finish(e)}
    }
    arm()
    replay.hold=false
  })
}

export const frameFile=(out,shot,i)=>join(out,shot.id+'-'+i+'.jpg')
export const samples=shot=>[0,Math.floor(shot.count/2),shot.count-1]
export function summary(rows,key){
  const a=rows.map(r=>r[key]).sort((x,y)=>x-y)
  return {p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1],max:a.at(-1)}
}

export async function record({page,errors,build},{plan,out,preview,director,scenario,stream,probe}){
  const {width,height,fps,season}=plan
  const firstError=errors.length
  const device=await rendererInfo(page)
  const report={...device,sha256:build.sha256,width,height,fps,preview,shots:[]}
  console.log(device.renderer??'Renderer unavailable')
  if(!await page.evaluate(season=>!!sim.replay&&new URL(location.href).searchParams.get('season')===season,season))
    throw Error('Start qa:live --reel with the matching season')
  if(page.viewportSize().width!==width||page.viewportSize().height!==height)
    await page.setViewportSize({width,height})
  if(director)await page.addScriptTag({path:director})
  const original=await page.evaluate(()=>({hold:sim.replay.hold,step:sim.replay.step}))
  const encoder=stream?createEncoder(plan,out):undefined
  try{
    for(const shot of plan.timeline){
      console.log('Recording',shot.id)
      const quality=scenario?(preview?0:1):2
      await page.evaluate(start,{shot,fps,quality})
      if(scenario)await page.evaluate(stage,{shot,release:false})
      const keep=new Set(samples(shot))
      const frame=index=>({index,save:keep.has(index),pose:sample(shot,index/Math.max(1,shot.count-1))})
      const warm=performance.now()
      await page.evaluate(batch,{frames:[frame(0)],warm:true,minimum:scenario?4:55,scenario})
      if(scenario)await page.evaluate(stage,{shot,release:true})
      const indices=probe?[0,1,2]:preview&&!scenario?[...keep]:Array.from({length:shot.count},(_,i)=>i)
      const rows=[],events={},begin=performance.now()
      for(let i=0;i<indices.length;){
        const group=indices.slice(i,i+(i===0?1:5))
        const data=await page.evaluate(batch,{frames:group.map(frame),preview,scenario})
        if(errors.length>firstError)throw Error(errors.slice(firstError).join('\n'))
        for(const {image,...row} of data){
          rows.push(row)
          for(const key of ['impact','inverted','secondary'])if(row[key])events[key]??=row.index
          if(!image)continue
          const bytes=Buffer.from(image,'base64')
          if(!stream||keep.has(row.index))await writeFile(frameFile(out,shot,row.index),bytes)
          if(encoder)await encoder.write(bytes)
        }
        i+=group.length
        const remaining=Math.ceil((performance.now()-begin)*(indices.length-i)/i/1000)
        console.log(shot.id,i+'/'+indices.length,remaining+'s left')
        await writeFile(join(out,'progress.json'),JSON.stringify({shot:shot.id,done:i,total:indices.length,remainingSeconds:remaining}))
      }
      const wallMs=performance.now()-begin
      const metrics=await page.evaluate(()=>{
        const {memory,programs}=sim.renderer.info
        const {width,height}=sim.renderer.domElement
        return {width,height,...memory,programs:programs?.length,heapBytes:performance.memory?.usedJSHeapSize}
      })
      const drawn=rows.filter(r=>r.drawn)
      report.shots.push({id:shot.id,events,warmMs:begin-warm,wallMs,metrics,
        renderMs:summary(drawn,'renderMs'),captureMs:summary(drawn,'captureMs'),calls:summary(drawn,'calls'),triangles:summary(drawn,'triangles'),rows})
      if(probe)report.estimatedSeconds=Math.ceil(plan.total*wallMs/rows.length/1000)
      await writeFile(join(out,'capture.json'),JSON.stringify(report,null,2))
      if(probe)break
      if(scenario)verifyEvents(shot.data.name,events)
      await page.evaluate(s=>window.zpDirector?.cleanup?.(sim,s),shot)
    }
    await encoder?.finish()
    return report.shots.map(({id,events,wallMs})=>({id,events,wallMs}))
  }finally{
    encoder?.abort()
    await page.evaluate(({hold,step})=>{
      Object.assign(sim.replay,{hold,step,targets:undefined,pose:undefined,capture:undefined,applyPose:undefined})
    },original).catch(()=>{})
  }
}

export async function capture(options){
  const {width,height,season}=options.plan
  const build=await hashStandalone()
  await withBrowser(async browser=>{
    const game=await openGame(browser,{file:build.path,viewport:{width,height},query:'qa&reel&season='+season,hash:options.scenario?'home':'april',timeout:300000,maxLength:400})
    if(game.errors.length)throw Error(game.errors.join('\n'))
    await record({...game,build},options)
  },{args:['--enable-gpu']})
}
