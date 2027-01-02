import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {withBrowser,openGame,visitor,shot} from './harness.mjs'
import {previewServer} from './servers.mjs'

// Choosing a character in the start lobby: node qa/person.mjs [dir]
const dir=process.argv[2]??'dist/person'
await mkdir(dir,{recursive:true})
const server=await previewServer()
const views={desktop:{viewport:{width:1280,height:720}},phone:{viewport:{width:390,height:844},hasTouch:true,isMobile:true,query:'mobile=1'},
  sideways:{viewport:{width:844,height:390},hasTouch:true,isMobile:true,query:'mobile=1'}}
try{
  await withBrowser(browser=>Promise.all(Object.entries(views).map(async([name,view])=>{
    const {page,errors}=await openGame(browser,{...visitor,base:server.game,query:'',frames:false,waitUntil:'domcontentloaded',...view})
    await page.locator('#lobby .open .go').click()
    await page.locator('#lobby .skyFoot .go').click()
    await shot(page,dir,name+'-garage')
    await page.locator('#lobby .who').click()
    const crowd=page.locator('#person .personCrowd button')
    await crowd.nth(9).waitFor()
    assert.equal(await crowd.count(),10,'nine people and the game\'s own choice')
    assert.equal(await crowd.first().getAttribute('aria-pressed'),'true','nothing is chosen for a new player')
    await crowd.nth(2).click()
    // Winter is the season of a new visit: the jacket of this woman takes a dye.
    await page.locator('#person [data-shade=top8]').click()
    await page.locator('#person [data-shade=hat12]').click()
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['zp-person'])),{body:2,top:8,legs:0,hat:12,hair:0})
    const fits=await page.evaluate(()=>{
      const d=document.getElementById('person'),r=d.getBoundingClientRect()
      return {inside:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,wide:d.scrollWidth<=d.clientWidth,
        small:matchMedia('(pointer:coarse)').matches?[...d.querySelectorAll('button')].filter(b=>b.offsetWidth<44||b.offsetHeight<44).length:0}
    })
    assert.deepEqual(fits,{inside:true,wide:true,small:0},name)
    await shot(page,dir,name+'-panel')
    await page.locator('#person .personDone').click()
    await page.locator('#person').waitFor({state:'detached'})
    await page.locator('#lobby .who').click()
    assert.equal(await crowd.nth(2).getAttribute('aria-pressed'),'true','the choice is kept')
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('#lobby>.go').isVisible(),'the lobby is still there')
    assert.deepEqual(errors,[])
    console.log(name,'ok')
    await page.close()
  })))
}finally{server.close?.()}
