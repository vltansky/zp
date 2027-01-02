import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

await withBrowser(async browser=>{
  for(const [touch,viewport] of [[false,{width:1280,height:800}],[true,{width:390,height:844}],[true,{width:844,height:390}]]){
    const html='<canvas id="game"></canvas><div id="loading"></div><div id="ui"><button id="voiceMic" hidden></button><div id="voiceHint" hidden></div></div><dialog id="settings"><section id="pane-controls"><h3>Керування</h3></section></dialog>'
    const source=[
      "import {controlsGuide} from './src/controlsGuide.ts'",
      "import {links} from './src/pauseMenu.ts'",
      'document.body.classList.toggle("touchUi",'+touch+')',
      'window.host={touch:'+touch+',paused:false}',
      'window.links=links',
      'controlsGuide(window.host)',
      'window.touches=0',
      "document.getElementById('game').addEventListener('pointerdown',()=>window.touches++)"
    ].join('\n')

    const {page,errors,reload}=await mount(browser,source,{query:'qa'+(touch?'&touch=1':''),viewport,hasTouch:touch,html})
    page.setDefaultTimeout(10000)
    await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
    await reload()
    const card=page.locator('#controlsGuide'),nudge=page.locator('#voiceGuide')
    await page.clock.runFor(2000)
    assert.equal(await card.isVisible(),false,'wait until loading ends')
    assert.equal(await page.evaluate(()=>localStorage.getItem('zp-controls-guide')),null)
    await page.evaluate(()=>document.getElementById('loading').remove())
    await page.clock.runFor(1500)
    assert.equal(await card.isVisible(),true)
    assert.equal(await page.evaluate(()=>document.activeElement===document.body),true,'does not take focus')
    assert.equal(await page.evaluate(()=>host.paused),false)
    assert.equal(await page.evaluate(()=>localStorage.getItem('zp-controls-guide')),'1')

    await page.clock.runFor(300)
    const box=await card.boundingBox()
    assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width&&box.y+box.height<=viewport.height,JSON.stringify(box))
    assert.ok(box.height<viewport.height*(touch&&viewport.width>viewport.height?.75:.6),'compact card: '+JSON.stringify(box))
    const rows=await card.locator('dl>div').evaluateAll(els=>els.map(e=>{
      const a=e.querySelector('dt').getBoundingClientRect(),b=e.querySelector('dd').getBoundingClientRect()
      return {side:b.left>=a.right-1,key:e.querySelector('kbd')?.textContent??''}
    }))
    assert.ok(rows.every(r=>r.side),'keys and descriptions sit side by side')
    if(touch){
      assert.equal(await card.locator('dl>div').count(),6)
      assert.equal(await card.locator('dl kbd').count(),0)
      const text=await card.innerText()
      for(const word of ['джойстик','мікрофона','радіо','камери','Чат','Перейти'])assert.ok(text.includes(word),word)
    }else assert.deepEqual(rows.map(r=>r.key),['~','R','Z','T','M'])

    const first=await card.locator('dd').first().boundingBox()
    await page.mouse.click(first.x+first.width/2,first.y+first.height/2)
    assert.equal(await page.evaluate(()=>touches),1,'touches through the card reach the game')

    await page.evaluate(()=>document.getElementById('settings').showModal())
    assert.equal(await card.isVisible(),false)
    assert.equal(await page.locator('#controlsGuideHelp').isVisible(),true)
    assert.equal(await page.locator('#controlsGuideHelp a').getAttribute('href'),'https://t.me/misto_ua_updates')
    const urls=await page.evaluate(()=>links.map(l=>l.href))
    assert.ok(urls.includes('https://t.me/misto_ua_updates'))
    assert.ok(urls.includes('https://t.me/misto_ua_official'))
    await page.evaluate(()=>document.getElementById('settings').close())
    await page.clock.runFor(500)
    if(touch)await card.locator('button').tap()
    else await card.locator('button').click()
    assert.equal(await card.isVisible(),false)

    await page.clock.runFor(25000)
    assert.equal(await nudge.isVisible(),false,'no voice nudge while voice is unavailable')
    await page.evaluate(()=>{document.getElementById('voiceMic').hidden=false})
    await page.clock.runFor(1000)
    assert.equal(await nudge.isVisible(),true)
    await page.evaluate(()=>document.getElementById('voiceMic').click())
    assert.equal(await nudge.isVisible(),false,'using the microphone removes the nudge')

    async function restart(){
      await reload()
      await page.evaluate(()=>document.getElementById('loading')?.remove())
    }
    await restart()
    await page.evaluate(()=>{document.getElementById('voiceMic').hidden=false})
    await page.clock.runFor(31000)
    assert.equal(await card.isVisible(),false,'not shown again on this device')
    assert.equal(await nudge.isVisible(),false,'voice nudge does not repeat')

    await page.evaluate(()=>localStorage.removeItem('zp-controls-guide'))
    await restart()
    await page.clock.runFor(1500)
    assert.equal(await card.isVisible(),true)
    await page.clock.runFor(31000)
    assert.equal(await card.isVisible(),false,'hides by itself')
    assert.deepEqual(errors,[])
    await page.close()
    console.log('controls guide passed',touch?'touch':'desktop',viewport.width+'x'+viewport.height)
  }
})
