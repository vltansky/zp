import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'

await withBrowser(async browser=>{
  // Request the optional title and its theme.
  const {page}=await openGame(browser,{query:'menu',frames:false,hasTouch:true,isMobile:true,viewport:{width:390,height:844},
    init:()=>{
      // This check follows the live streams. The game's own stations are in radio.mjs.
      window.tracks=[];window.playCalls=0
      window.Audio=class extends Audio{
        constructor(...args){super(...args);window.tracks.push(this)}
        play(){window.playCalls++;return super.play()}
      }
    },
    // Exercise real browser playback without contacting a live station.
    setup:page=>page.route('https://**',route=>route.fulfill({path:'assets/khorta-menu.mp3',contentType:'audio/mpeg'}))})
  // Only the web build waits at the invitation before loading the city.
  if(await page.locator('#invite').isVisible())await page.locator('#invite').tap({force:true})
  await page.locator('#playCity').waitFor()
  const mute=page.locator('#theme')
  assert.equal(await mute.getAttribute('aria-pressed'),'false')
  // A pending request may not have a PerformanceResourceTiming entry yet.
  const hasTitleSource=()=>page.evaluate(()=>window.tracks[0].hasAttribute('src'))
  // The first touch can dismiss #invite before the finger lifts over the menu.
  await page.locator('.cityTitle').dispatchEvent('pointerup',{pointerType:'touch',pointerId:42})
  assert.equal(await hasTitleSource(),false,'no title track queued before touching the menu')
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('.mp3'))),false,'the theme waits for a gesture')
  // Neither the title opening nor the press that enters the city starts a snippet.
  await page.locator('#playCity').dispatchEvent('pointerdown')
  await page.locator('#playCity').dispatchEvent('pointerup')
  assert.equal(await page.evaluate(()=>window.playCalls),0)
  assert.equal(await hasTitleSource(),false,'entering the city bypasses the theme')
  // A first touch on the title starts the theme, which rises in gently.
  await page.locator('.cityTitle').tap()
  await page.waitForFunction(()=>window.tracks[0]?.currentTime>.65)
  const rising=await page.evaluate(()=>window.tracks[0].volume)
  assert.ok(rising>0&&rising<.4,`fade-in volume ${rising}`)
  // Entering the city fades the theme out and hands over to the radio.
  await page.locator('#playCity').tap()
  await page.waitForFunction(()=>window.tracks[0].paused&&window.tracks[0].volume===0)
  await page.waitForFunction(()=>window.tracks[1]?.currentTime>0)
  assert.deepEqual(await page.evaluate(()=>window.tracks.map(t=>[t.loop,t.paused,t.muted,t.volume])),[[false,true,false,0],[false,false,false,.14]])
  // In the city the speaker lives in the pause menu's settings tab.
  const music=page.locator('#musicSound')
  const toggle=async(control=mute)=>{
    await page.locator('#menuBtn').tap();await page.locator('#tab-settings').tap()
    await control.tap();await page.locator('#closeMenu').tap()
  }
  await toggle()
  assert.equal(await page.evaluate(()=>window.tracks[1].muted),true)
  await toggle()
  assert.equal(await page.evaluate(()=>window.tracks[1].muted),false)
  // The Esc pause menu after entry never reopens the title or replays the theme.
  const count=await page.evaluate(()=>window.tracks.length)
  for(let i=0;i<2;i++){
    await page.keyboard.press('Escape')
    await page.locator('#settings[open]').waitFor()
    await page.waitForTimeout(500)
    assert.equal(await page.locator('#cityMenu[open]').count(),0)
    assert.equal(await page.evaluate(n=>window.tracks.length===n&&window.tracks[0].paused,count),true)
    await page.keyboard.press('Escape')
    await page.locator('#settings').waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>window.tracks[0].paused),true)
  }
  const station=await page.evaluate(()=>window.tracks[1].src)
  assert.match(station,/HitFM_Best/)
  // Holding R advances only once, from the greatest hits to the Ukrainian ones.
  await page.keyboard.down('r')
  await page.keyboard.down('r')
  await page.keyboard.up('r')
  assert.equal(await page.evaluate(()=>window.tracks[1].paused&&window.tracks.length===3),true)
  await page.waitForFunction(()=>window.tracks[2]?.currentTime>0)
  assert.match(await page.evaluate(()=>window.tracks[2].src),/HitFM_Ukr/)
  // Disabling music stops the stream without changing the engine, city or master sound.
  await toggle(music)
  assert.equal(await page.evaluate(()=>window.tracks[2].paused),true)
  assert.equal(await mute.getAttribute('aria-pressed'),'false')
  for(const id of ['sound','citySound'])assert.equal(await page.locator('#'+id).isChecked(),true)
  await page.keyboard.press('r')
  await page.evaluate(()=>window.dispatchEvent(new Event('online')))
  assert.equal(await page.evaluate(()=>window.tracks.length),3)
  // A saved choice silences the next title, even after cycling the master mute.
  await page.reload()
  if(await page.locator('#invite').isVisible())await page.locator('#invite').tap({force:true})
  await page.locator('#playCity').waitFor()
  // An automated browser needs a gesture on every visit.
  await page.locator('.cityTitle').tap()
  await page.waitForFunction(()=>window.tracks[0])
  assert.equal(await music.isChecked(),false)
  assert.equal(await page.evaluate(()=>window.tracks[0].muted),true)
  await mute.tap()
  await mute.tap()
  assert.equal(await page.evaluate(()=>window.tracks[0].muted),true)
  await page.locator('#playCity').tap()
  await page.waitForFunction(()=>window.tracks[0].paused&&window.tracks[0].volume===0)
  assert.equal(await page.evaluate(()=>window.tracks.length),1)
  await toggle(music)
  await page.waitForFunction(()=>window.tracks[1]?.currentTime>0)
  assert.equal(await page.evaluate(()=>window.tracks[1].muted),false)
},{args:['--autoplay-policy=user-gesture-required']})
