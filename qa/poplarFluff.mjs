import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,jumpTo} from './harness.mjs'

await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{viewport:{width:480,height:320},query:'qa&reference&season=summer',hash:'home'})
  await jumpTo(page,{x:-34,z:-30,yaw:2.24,pitch:-.24,fov:56},undefined,{drain:true})
  const state=await page.evaluate(()=>{
    const {fluff,renderer,player,cam,sky}=sim
    const [banks,seeds]=fluff.group.children
    // Production Three.js may suppress shader errors. Check the linked programs
    // directly, since an empty gutter otherwise passes the page-error check.
    const gl=renderer.getContext()
    const linked=[banks,seeds].map(mesh=>{
      const program=renderer.properties.get(mesh.material).currentProgram?.program
      return !!program&&gl.getProgramParameter(program,gl.LINK_STATUS)
    })
    const m=banks.instanceMatrix.array
    let i=0
    while(i<banks.count&&Math.hypot(m[i*16+12]-player.x,m[i*16+14]-player.z)>6)i++
    if(i===banks.count)throw Error('No deposits along Patriotychna')
    const u=Math.sin(player.yaw),v=-Math.cos(player.yaw)
    const car={x:m[i*16+12]+2*u,z:m[i*16+14]+2*v,u,v,speed:9,lane:{road:{}}}
    // Reference mode holds the wind clock. Step just the wake past one bank
    // and let the entire pool settle before trying the other vehicle owner.
    function frame(drive=false,cars=[]){
      fluff.frame(cam.position,{...player,...car,drive,yaw:player.yaw},cars,.05,true,sky.light,sky.dir,renderer.domElement.height)
      return seeds.geometry.drawRange.count
    }
    const volume=seeds.material.uniforms.shell.value
    fluff.frame(cam.position,{...player,trip:{car:{...car,service:{coach:true}}}},[],0,true,sky.light,sky.dir,renderer.domElement.height)
    const coach=[volume.z,volume.w]
    const idle=frame(),street=[volume.z,volume.w]
    // A nearby host sends positions without lanes. Only known street traffic
    // can lift deposits, even with mirrored or elevated cars in the same frame.
    const skipped=frame(false,[{...car,lane:undefined},{...car,lane:{road:{bridge:true}}}])
    const traffic=frame(false,[car])
    for(let n=0;n<125;n++)frame()
    return {linked,coach,street,idle,skipped,traffic,settled:frame(),own:frame(true)}
  })
  assert.deepEqual(state.linked,[true,true])
  assert.deepEqual(state.coach,[1.32,6.2])
  assert.deepEqual(state.street,[0,0])
  assert.equal(state.skipped,state.idle)
  assert.ok(state.traffic>state.idle&&state.own>state.idle)
  assert.equal(state.settled,state.idle)
  // Aim across the gutter at a dry mat. Reference mode holds simulation
  // time still, so step the flash independently of the machine frame rate.
  await jumpTo(page,{x:-31,z:-27.75,yaw:-2.51,pitch:-.72,fov:56},undefined,{drain:true})
  const action=page.getByRole('button',{name:/Підпалити пух/})
  await action.waitFor()
  await page.keyboard.press('KeyE')
  const flash=dt=>page.evaluate(dt=>{
    const {cam,player,fluff,sky,renderer}=sim
    fluff.frame(cam.position,player,[],0,true,sky.light,sky.dir,renderer.domElement.height,dt)
    const fire=fluff.group.children[2]
    return fire.visible&&fire.geometry.drawRange.count>0
  },dt)
  assert.ok(await flash(.24))
  await settle(page)
  assert.ok(await page.evaluate(()=>{
    const {fluff,renderer}=sim,gl=renderer.getContext()
    const program=renderer.properties.get(fluff.group.children[2].material).currentProgram?.program
    return !!program&&gl.getProgramParameter(program,gl.LINK_STATUS)
  }))
  assert.equal(await flash(35),false)
  assert.equal(await action.count(),0)
  assert.equal(await flash(151),false)
  await action.waitFor()
  for(const weather of ['Rain','Clear']){
    await page.evaluate(w=>{sim.sky.weather=w;sim.sky.set()},weather)
    await settle(page)
    assert.equal(await page.evaluate(()=>sim.fluff.group.children[1].visible),weather==='Clear')
    assert.ok(await page.evaluate(()=>sim.fluff.group.children[0].material.opacity>0))
    assert.equal(await action.isVisible(),weather==='Clear')
  }
  await page.keyboard.press('Escape')
  await page.locator('#tab-settings').click()
  await page.locator('#poplarFluff').uncheck()
  await page.keyboard.press('Escape')
  await settle(page)
  assert.equal(await page.evaluate(()=>sim.fluff.group.visible),false)
  assert.equal(await action.count(),0)
  await page.reload()
  await page.waitForFunction(()=>window.sim?.stats.frames>5)
  assert.equal(await page.locator('#poplarFluff').isChecked(),false)
  assert.equal(await page.evaluate(()=>sim.fluff.group.visible),false)
  assert.deepEqual(errors,[])
})
