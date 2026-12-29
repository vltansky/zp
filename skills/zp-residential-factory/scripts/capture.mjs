// Internal helper for capture.py. The caller validates the poses and creates a fresh external directory.
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {jumpTo,openGame,settle,standalone,withBrowser} from '../../../qa/harness.mjs'

import {previewServer} from '../../../qa/servers.mjs'

const {directory,poses,chromium,traffic=true}=JSON.parse(readFileSync(0,'utf8'))
const timeout=1_800_000
const build=createHash('sha256').update(readFileSync(standalone)).digest('hex')
// Serve only the prebuilt dist. The browser may disallow file URLs.
process.env.ZP_NO_REBUILD='1'
const server=await previewServer()
try{
  await withBrowser(async browser=>{
    const {page,errors}=await openGame(browser,{base:server.url+'/zp/Zaporizhzhia.html',query:'qa&reference&mobile=1'+(traffic?'':'&traffic=off'),
      frames:0,setup:p=>p.setDefaultTimeout(timeout),waitUntil:'domcontentloaded',timeout,deviceScaleFactor:1,
      viewport:{width:poses[0].width,height:poses[0].height}})
    await page.evaluate(()=>{
      Object.assign(sim.sky,{hour:14,weather:'Clear',quality:0})
      sim.sky.reduce(true)
      sim.sky.set()
      sim.resize()
    })
    for(const [index,pose] of poses.entries()){
      const key='frame'+String(index).padStart(4,'0')
      if(pose.key!==key)throw Error('Unexpected camera key')
      console.log(key,pose.way)
      if(poses[index-1]?.eye_m)await page.evaluate(()=>{if(sim.ui.photo.active)sim.ui.photo.toggle()})
      await page.setViewportSize({width:pose.width,height:pose.height})
      await jumpTo(page,pose,undefined,{drain:true,glazing:false,frames:3,timeout})
      if(pose.eye_m){
        await page.evaluate(({x,z,eye_m,heading,pitch,fov})=>{
          const {cam,ui,world}=sim
          ui.photo.toggle()
          if(!ui.photo.active)throw Error('Photo mode unavailable')
          cam.position.set(x,world.height(x,z)+eye_m,z)
          ui.photo.yaw=heading*Math.PI/180
          ui.photo.pitch=pitch
          cam.fov=fov
          cam.updateProjectionMatrix()
        },pose)
        await settle(page,{drain:true,glazing:false,frames:3,timeout})
      }
      const live=await page.evaluate(()=>{
        const {player:p,cam,renderer}=sim
        const lens=sim.ui.photo.active?{
          eye_m:cam.position.y-sim.world.height(cam.position.x,cam.position.z),
          yaw:-cam.rotation.y,pitch:cam.rotation.x
        }:{}
        return {traffic:sim.ui.traffic,queue:sim.district.queue.length,frames:sim.stats.frames,cam:cam.position.toArray(),
          yaw:p.yaw,pitch:p.pitch,fov:cam.fov,free:p.free(p.x,p.z),lost:renderer.getContext().isContextLost(),...lens}
      })
      const angle=live.yaw-pose.heading*Math.PI/180
      const valid=live.traffic===traffic&&live.free&&!live.lost&&!live.queue&&!errors.length&&
        (pose.eye_m===undefined?live.eye_m===undefined:Math.abs(live.eye_m-pose.eye_m)<.01)&&
        Math.hypot(live.cam[0]-pose.x,live.cam[2]-pose.z)<.5&&
        Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.001&&
        Math.abs(live.pitch-pose.pitch)<.001&&Math.abs(live.fov-pose.fov)<.1
      const image=valid?key+'.png':null
      if(image){
        const png=await page.screenshot({timeout,style:'#ui, #radar { visibility: hidden !important }'})
        writeFileSync(join(directory,image),png,{flag:'wx'})
      }
      appendFileSync(join(directory,'poses.jsonl'),JSON.stringify({build,pose,live,errors,image})+'\n')
      if(!valid)process.exitCode=1
    }
  },chromium?{executablePath:chromium}:{})
}finally{
  await server.stop()
}
