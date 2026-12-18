import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']})
try{
  const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
  await page.addInitScript(()=>{
    window.tracks=[]
    window.Audio=class extends Audio{
      constructor(...args){super(...args);window.tracks.push(this)}
    }
  })
  // Exercise real browser playback without contacting a live station.
  await page.route('https://**',route=>route.fulfill({path:'assets/khorta-menu.mp3',contentType:'audio/mpeg'}))
  await page.goto(new URL('../dist/Zaporizhzhia.html',import.meta.url).href)
  await page.locator('#playCity').waitFor()
  const mute=page.locator('#theme')
  assert.equal(await mute.getAttribute('aria-pressed'),'false')
  await page.locator('#playCity').tap()
  await page.waitForFunction(()=>window.tracks[0].currentTime>.65)
  assert.deepEqual(await page.evaluate(()=>window.tracks.map(t=>[t.loop,t.paused,t.muted,t.volume])),[[false,false,false,.2]])
  // In the city the speaker lives in the pause menu's settings tab.
  const toggle=async()=>{
    await page.locator('#menuBtn').tap();await page.locator('#tab-settings').tap()
    await mute.tap();await page.locator('#resume').tap()
  }
  await toggle()
  assert.equal(await page.evaluate(()=>window.tracks[0].muted),true)
  await page.evaluate(()=>{const t=window.tracks[0];t.currentTime=t.duration-.25})
  await page.waitForFunction(()=>window.tracks[1]?.currentTime>0)
  assert.deepEqual(await page.evaluate(()=>window.tracks.map(t=>[t.ended,t.muted,t.volume])),[[true,true,.2],[false,true,.35]])
  await toggle()
  assert.equal(await page.evaluate(()=>window.tracks[1].muted),false)
  // The Esc pause menu after entry never reopens the title or replays the theme.
  const count=await page.evaluate(()=>window.tracks.length)
  for(let i=0;i<2;i++){
    await page.keyboard.press('Escape')
    await page.locator('#settings[open]').waitFor()
    await page.waitForTimeout(500)
    assert.equal(await page.locator('#cityMenu[open]').count(),0)
    assert.equal(await page.evaluate(n=>window.tracks.length===n&&window.tracks[0].ended&&window.tracks[0].paused,count),true)
    await page.keyboard.press('Escape')
    await page.locator('#settings').waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>window.tracks[0].ended),true)
  }
}finally{
  await browser.close()
}
