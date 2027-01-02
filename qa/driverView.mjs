import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,shot} from './harness.mjs'
import {garageFleet} from '../src/vehiclePose.ts'

// Fixed reference captures deliberately disable the driver's camera.
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{query:'qa',hash:'april',viewport:{width:980,height:600},timeout:180000})
  await page.evaluate(()=>{
    const {player,sky}=sim
    sky.hour=14;sky.weather='Clear';sky.set()
    if(!player.drive)player.toggle('opening')
    sim.ui.mode()
  })
  // Driving releases the curated April lens on the first simulation frame.
  await settle(page,{drain:true,glazing:false,timeout:120000})
  const initial=await page.evaluate(()=>sim.cam.fov)
  await page.keyboard.press('KeyZ')
  assert.ok(await page.isChecked('#cabinSeat'))
  assert.equal(await page.getAttribute('#viewSeat','aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-cabin')),'1')
  const frame=async(name,frames=3)=>{
    await settle(page,{frames,drain:true,glazing:false,timeout:120000})
    assert.ok(await page.evaluate(()=>sim.cam.fov===71&&!sim.renderer.getContext().isContextLost()))
    await shot(page,process.argv[2],name)
  }
  for(let i=0;i<garageFleet.length;i++){
    await page.selectOption('#model',{index:i},{force:true})
    await frame('car'+i)
  }
  await page.selectOption('#model',{index:2},{force:true})
  await page.evaluate(()=>{sim.sky.weather='Storm';sim.sky.set()})
  await frame('storm',12)
  await page.keyboard.press('KeyZ')
  await settle(page,{drain:true,glazing:false})
  assert.equal(await page.evaluate(()=>sim.cam.fov),initial)
  assert.equal(await page.getAttribute('#viewSeat','aria-pressed'),'false')
  assert.equal(await page.evaluate(()=>localStorage.getItem('zp-cabin')),'0')
  // The camera has no button on a computer: its key outlives the first lesson, in the usual HUD too.
  await page.waitForFunction(()=>!document.querySelector('#hint .lesson'),undefined,{timeout:60000})
  assert.ok(await page.evaluate(()=>document.body.classList.contains('compactHud')))
  assert.ok(await page.isVisible('#hint [data-key=Z]'))
  assert.ok(await page.isHidden('#hint [data-key=M]'))
  await shot(page,process.argv[2],'hint')
  assert.deepEqual(errors,[])
})
