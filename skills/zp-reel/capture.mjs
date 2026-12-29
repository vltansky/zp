import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {openGame,withBrowser} from '../../qa/harness.mjs'
import {sample} from './plan.mjs'

// This function runs in Chrome. Keep the player close to the shot so the game
// streams the right district even when the nearest menu stop is kilometres away.
async function start({shot,fps}){
  const {sky,world,cam,player:p,replay,city,ui}=sim
  if(!replay)throw Error('Rebuild the standalone with pnpm standalone for QA replay support')
  const [x,z]=shot.anchor
  const stop=city.places.find(place=>place.id===shot.place)
  const first=shot.path[0]
  const target=first?[first.aim[0],first.aim[2]]:[x,z-1]
  const base=shot.absolute?0:world.height(x,z)
  Object.assign(sky,{hour:shot.hour,weather:shot.weather,quality:2})
  sky.set()
  sim.resize()
  ui.traffic=shot.traffic
  sim.jump(stop??{id:'reel',name:shot.id,p:[x,z],target})
  if(shot.drive&&!p.drive)p.toggle('opening')
  if(shot.drive&&!p.drive)throw Error('Could not enter vehicle')
  const director=window.zpDirector
  await director?.setup?.(sim,shot)
  replay.step=1000/fps
  replay.hold=true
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
function batch({frames,warm}){
  const {replay,district}=sim
  return new Promise((resolve,reject)=>{
    const images=[]
    let n=0
    const timer=setTimeout(()=>finish(Error('No finished frames in 120 seconds')),120000)
    function finish(error){
      clearTimeout(timer)
      replay.hold=true
      replay.pose=replay.capture=undefined
      if(error)reject(error)
      else resolve(images)
    }
    replay.pose=()=>{
      try{replay.applyPose(frames[warm?0:n])}catch(e){finish(e)}
    }
    replay.capture=canvas=>{
      try{
        if(warm){
          if(++n%25===0)district.load(Infinity)
          if(n>=55&&!district.queue.length)finish()
          else if(n>=360)finish(Error('District did not settle at the opening pose'))
        }else{
          images.push(canvas.toDataURL('image/jpeg',.97).split(',')[1])
          if(++n===frames.length)finish()
        }
      }catch(e){finish(e)}
    }
    replay.hold=false
  })
}

export const frameFile=(out,shot,i)=>join(out,shot.id+'-'+i+'.jpg')
export const samples=shot=>[0,Math.floor(shot.count/2),shot.count-1]

export async function capture(plan,out,preview,director){
  const {width,height,fps,season}=plan
  await withBrowser(async browser=>{
    const {page,errors}=await openGame(browser,{viewport:{width,height},query:'qa&reel&season='+season,hash:'april',timeout:180000,maxLength:400})
    if(director)await page.addScriptTag({path:director})
    for(const shot of plan.timeline){
      console.log('Recording',shot.id)
      await page.evaluate(start,{shot,fps})
      const frame=index=>({index,pose:sample(shot,index/Math.max(1,shot.count-1))})
      await page.evaluate(batch,{frames:[frame(0)],warm:true})
      const indices=preview?[...new Set(samples(shot))]:Array.from({length:shot.count},(_,i)=>i)
      for(let i=0;i<indices.length;i+=5){
        const group=indices.slice(i,i+5)
        const data=await page.evaluate(batch,{frames:group.map(frame)})
        if(errors.length)throw Error(errors.join('\n'))
        await Promise.all(data.map((d,j)=>writeFile(frameFile(out,shot,group[j]),Buffer.from(d,'base64'))))
      }
      await page.evaluate(s=>window.zpDirector?.cleanup?.(sim,s),shot)
    }
  },{args:['--enable-gpu']})
}
