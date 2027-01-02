import assert from 'node:assert/strict'
import {withBrowser,openGame,shot,settle} from './harness.mjs'

const [out]=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{noRaster:'runner',viewport:{width:1280,height:800},hash:'city-igroteka',idle:true,timeout:150000})
  const action=page.locator('#mode')
  await action.waitFor({state:'visible'})
  assert.match(await action.innerText(),/Увійти в ігротеку/)
  const position=()=>page.evaluate(()=>[sim.player.x,sim.player.y,sim.player.z])
  const landing=await position()
  if(out)await shot(page,out,'landing')
  await page.keyboard.press('KeyE')
  await page.waitForFunction(()=>sim.player.inClub)
  await settle(page,{frames:6,glazing:false})
  assert.match(await action.innerText(),/Вийти з ігротеки/)
  if(out)await shot(page,out,'club')
  const entry=await position()
  await page.keyboard.down('KeyW')
  try{
    await page.waitForFunction(z=>sim.player.z>z+1,entry[2])
  }finally{
    await page.keyboard.up('KeyW')
  }
  await action.click()
  await page.waitForFunction(()=>!sim.player.inClub)
  assert.deepEqual(await position(),landing)
  assert.deepEqual(errors,[])
})
