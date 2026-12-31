import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame,settle} from './harness.mjs'
import views from './beachViews.json' with {type:'json'}

const folder=process.argv[2]??'dist/shore-walk'
await mkdir(folder,{recursive:true})
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:process.argv[3],hash:'beach-landing',viewport:{width:960,height:720},console:true,frames:8})
  await page.waitForFunction(()=>!sim.district.queue.length)
  const snapshot=async name=>{
    await settle(page,{frames:6})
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
    const onDeck=p.free(p.x,p.z,true)
    const canExit=p.free(-825.55,1446.74,false)
    const canCross=p.free(-864,1439,false)
    // Calling the car from a footpath now moves the driver to a clear lane.
    const x=p.x,z=p.z
    const called=p.toggle()
    const {edge,d}=sim.world.street(p.x,p.z,false,true)
    const lane=!!edge&&d<=edge.r.w/2&&!sim.world.wet(p.x,p.z)&&p.free(p.x,p.z,true,p.yaw)
    const road={x:p.x,z:p.z,offset:d,distance:Math.hypot(p.x-x,p.z-z)}
    const driving=called&&p.drive
    const exited=driving&&p.toggle()&&!p.drive
    return {onDeck,canExit,canCross,driving,lane,road,exited}
  })
  const {road,...access}=stops
  console.log('shore car',road)
  assert.ok(road.distance<120,JSON.stringify(road))
  assert.deepEqual(access,{onDeck:false,canExit:false,canCross:false,driving:true,lane:true,exited:true})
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
})
