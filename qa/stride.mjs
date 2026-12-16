import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'

const [dir='dist/stride',label='walk',file='dist/Zaporizhzhia.html',movie]=process.argv.slice(2)
const poses=JSON.parse(readFileSync('qa/trafficViews.json'))
if(movie){
  assert.ok(!existsSync(movie),'Choose a new MP4 path, existing recordings are preserved')
  assert.equal(spawnSync('ffmpeg',['-version']).status,0,'Video requires ffmpeg on PATH. Omit the last argument for stills.')
}
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
const fps=25
// Stream frames directly so review videos never require a directory
// of hundreds of uncompressed intermediate images.
const encoder=movie&&spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate',String(fps),
  '-i','pipe:0','-vcodec','libx264','-pix_fmt','yuv420p','-crf','16','-movflags','+faststart','-n',movie],
{stdio:['pipe','ignore','inherit']})
const done=encoder&&once(encoder,'close')
let encoderError
if(encoder)encoder.stdin.on('error',error=>{encoderError=error})
try{
  const page=await browser.newPage({viewport:{width:464,height:510}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.goto(pathToFileURL(file).href+'?qa&reference')
  const wait=n=>page.waitForFunction(n=>window.sim?.stats.frames>n+5&&!sim.district.queue.length&&!sim.glazing.busy,n)
  await wait(1)
  for(const key of ['pravda','sobornyi']){
    await wait(await page.evaluate(q=>{
      document.body.classList.add('clean')
      const {city,sky,stats,jump}=sim
      sky.hour=q.hour;sky.set()
      jump({...city.places[0],p:[q.x,q.z],target:[q.x+Math.sin(q.yaw),q.z-Math.cos(q.yaw)]},q)
      return stats.frames
    },poses.find(q=>q.id===key)))
    const info=await page.evaluate(()=>{
      const {foot,player,cam}=sim
      const w=foot.people.filter(w=>w.speed>0).slice(0,5).sort((a,b)=>a.cruise/a.scale-b.cruise/b.scale)[0]
      const cycle=w.stride?.length??1.53
      window.track=(angle,phase,dt)=>{
        if(dt)foot.frame(player,dt)
        if(phase!==null)w.phase=phase*cycle
        const dx=Math.sin(w.heading+angle)*3.15,dz=Math.cos(w.heading+angle)*3.15
        player.x=w.x+dx;player.z=w.z+dz;player.y=w.y-.75
        player.yaw=Math.atan2(-dx,dz);player.pitch=-.235
        cam.fov=41;cam.updateProjectionMatrix()
        return {frame:sim.stats.frames,travel:w.metres}
      }
      return {seed:w.seed,cycle,speed:w.cruise,steps:120*w.cruise/(w.scale*cycle)}
    })
    console.log(key,info)
    // Stills use matched phases. The film instead advances the actual
    // path follower by elapsed time, so cadence differences stay visible.
    for(const [i,a,t] of [[0,1.57,0],[1,1.57,.17],[2,1.57,.29],[3,.35,.47],[4,-1.03,.66]]){
      await wait(await page.evaluate(([a,t])=>track(a,t,0).frame,[a,t]))
      await page.screenshot({path:dir+'/'+label+'-'+key+'-'+i+'.png'})
    }
    if(encoder){
      let travel=0
      for(let i=0;i<fps*3;i++){
        const sample=await page.evaluate(({i,fps})=>track(1.57,i===0?0:null,i===0?0:1/fps),{i,fps})
        await page.waitForFunction(n=>sim.stats.frames>n+1,sample.frame)
        const frame=await page.screenshot({type:'jpeg',quality:95})
        if(encoderError)throw encoderError
        assert.equal(encoder.exitCode,null,'Video encoder stopped early')
        if(!encoder.stdin.write(frame))await Promise.race([once(encoder.stdin,'drain'),done])
        travel=sample.travel
      }
      console.log(key,'metres',travel)
      assert.ok(travel>2.5)
    }
    assert.equal(await page.evaluate(()=>sim.renderer.getContext().isContextLost()),false)
  }
  assert.deepEqual(errors,[])
}finally{
  if(encoder)encoder.stdin.end()
  await browser.close()
  if(done)assert.equal((await done)[0],0)
}
