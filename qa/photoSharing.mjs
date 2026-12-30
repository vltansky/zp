import assert from 'node:assert/strict'
import {withBrowser,openGame,loadGame} from './harness.mjs'
import {mkdir} from 'node:fs/promises'

const [file,out='dist/photoSharing']=process.argv.slice(2)
await mkdir(out,{recursive:true})
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,hash:'walk-back',viewport:{width:1280,height:800},frames:5,
    init:()=>{
      Object.defineProperties(navigator,{
        canShare:{value:({files})=>files[0] instanceof File},
        share:{value:async({files})=>{window.shared=files[0].type}},
      })
      window.open=url=>{window.telegram=url}
    }})
  await page.keyboard.press('p')
  await page.locator('#shutter').click()
  await page.locator('#openPhotoGallery').click()
  const album=page.locator('#photoGallery')
  await album.locator('img').waitFor({state:'visible'})
  await page.screenshot({path:out+'/gallery.png'})
  await album.locator('[data-share]').click()
  assert.equal(await page.evaluate(()=>window.shared),'image/png')
  await album.locator('[data-telegram]').click()
  const link=await album.locator('input').inputValue()
  assert.equal(new URL(await page.evaluate(()=>window.telegram)).searchParams.get('url'),link)
  assert.ok(link.startsWith('https://www.vltansky.com/zp/?season=summer#photo/'))
  await album.locator('[data-story]').click()
  await album.locator('[data-download]').waitFor({state:'visible'})
  await album.locator('[data-share]').click()
  assert.equal(await page.evaluate(()=>window.shared),'image/jpeg')
  await page.setViewportSize({width:390,height:844})
  assert.ok(await album.evaluate(el=>el.scrollWidth<=el.clientWidth))
  await page.screenshot({path:out+'/narrow.png'})
  const reel=album.locator('[data-reel]')
  if(await reel.isVisible()){
    await reel.click()
    await album.locator('video').waitFor({state:'visible'})
    await album.locator('[data-share]').click()
    assert.equal(await page.evaluate(()=>window.shared),'video/mp4')
  }
  const state=()=>page.evaluate(()=>[sim.ui.photo.active,...sim.cam.position.toArray(),sim.ui.photo.yaw,sim.ui.photo.pitch,sim.cam.fov,sim.sky.hour,sim.sky.weather])
  const before=await state()
  await page.goto('about:blank')
  await loadGame(page,{file,hash:new URL(link).hash.slice(1),frames:5})
  const after=await state()
  console.log({before,after})
  assert.equal(after[0],true)
  before.forEach((v,i)=>typeof v==='number'?assert.ok(Math.abs(after[i]-v)<.001):assert.equal(after[i],v))
  assert.deepEqual(errors,[])
})
