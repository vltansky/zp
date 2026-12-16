import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import views from './beachViews.json' with {type:'json'}

const folder=process.argv[2]??'dist/shore-walk'
const url=pathToFileURL(resolve(process.argv[3]??'dist/Zaporizhzhia.html'))
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:960,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  const settle=async()=>{
    const f=await page.evaluate(()=>sim.stats.frames)
    await page.waitForFunction(f=>sim.stats.frames>f+6&&!sim.district.queue.length&&!sim.glazing?.busy,f)
  }
  const snapshot=async name=>{
    await settle()
    const state=await page.evaluate(()=>{
      const {player:p,world,sky,renderer,stats,district}=sim
      let decks=0
      sky.scene.traverseVisible(o=>{if(o.name==='pier-decks')decks++})
      return {x:p.x,z:p.z,y:p.y,clear:p.free(p.x,p.z),water:world.wet(p.x,p.z),
        car:p.free(p.x,p.z,true),lost:renderer.getContext().isContextLost(),
        decks,pages:district.pages.size,triangles:stats.triangles,draws:stats.draws}
    })
    console.log(name,JSON.stringify(state))
    assert.ok(state.clear&&!state.lost,name)
    await page.screenshot({path:folder+'/'+name+'.png'})
    return state
  }
  await page.goto(url.href+'?qa&reference#beach-landing')
  await page.waitForFunction(()=>window.sim?.stats.frames>8&&!sim.district.queue.length)
  await page.evaluate(()=>document.body.classList.add('clean'))
  const first=await snapshot('approach')
  assert.ok(Math.hypot(first.x+817.26,first.z-1381.87)<.01&&first.decks>0)
  // Use the live fixed-step movement and the renderer's collision queries.
  // Let streaming settle at each turn, including the 1408 m tile boundary.
  for(const [name,x,z] of [['access',-822.54,1386.37],['seam',-841.5,1411.18],['junction',-854.03,1427.53],['far',-812.4,1463.4]]){
    const result=await page.evaluate(({x,z})=>{
      const p=sim.player
      let steps=0,maxStep=0
      while(Math.hypot(x-p.x,z-p.z)>.074&&++steps<1250){
        p.yaw=Math.atan2(x-p.x,p.z-z)
        const y=p.y
        p.tick(.02,1,0,true,false,false)
        maxStep=Math.max(maxStep,Math.abs(y-p.y))
      }
      p.speed=0
      return {steps,maxStep,x:p.x,z:p.z}
    },{x,z})
    assert.ok(result.steps<1250&&result.maxStep<.24,JSON.stringify(result))
    const state=await snapshot(name)
    assert.ok(Math.hypot(state.x-x,state.z-z)<.15)
    if(name!=='access')assert.ok(state.water&&!state.car&&state.decks>0)
  }
  const stops=await page.evaluate(()=>{
    const p=sim.player
    const canDrive=p.toggle()
    const canExit=p.free(-825.55,1446.74,false)
    const canCross=p.free(-864,1439,false)
    return {canDrive,canExit,canCross}
  })
  assert.deepEqual(stops,{canDrive:false,canExit:false,canCross:false})
  for(const [id,quality] of [['deck-photo',1],['deck-photo',0],['deck-photo',2],['beach-west',1],['north',1],['deck-return',1]]){
    const v=views.find(v=>v.id===id)
    await page.evaluate(({v,quality})=>{
      const {sky,jump,city}=sim
      sky.quality=quality;sky.weather=v.weather??'Clear';sky.hour=v.hour;sky.set()
      jump({...city.places[0],p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
    },{v,quality})
    const s=await snapshot(id+'-'+quality)
    assert.ok(Math.hypot(s.x-v.x,s.z-v.z)<.01)
    if(id.startsWith('deck-'))assert.ok(s.decks&&s.water&&!s.car)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
