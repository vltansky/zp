import assert from 'node:assert/strict'
import {withBrowser,visitor} from './harness.mjs'

const origin=new URL(process.env.ZP_LIVE_ORIGIN??'https://www.vltansky.com').origin
const timeout=45_000

await withBrowser(async browser=>{
  const page=await browser.newPage({
    viewport:{width:390,height:844},
    hasTouch:true,
    isMobile:true,
    userAgent:visitor.userAgent,
    reducedMotion:'reduce',
  })
  await page.addInitScript(visitor.init)
  const failedScripts=[]
  page.on('response',response=>{
    if(response.status()>=400&&response.url().startsWith(origin+'/zp/')&&response.request().resourceType()==='script'){
      failedScripts.push({status:response.status(),url:response.url()})
    }
  })
  page.on('requestfailed',request=>{
    if(request.url().startsWith(origin+'/zp/')&&request.resourceType()==='script'){
      failedScripts.push({error:request.failure()?.errorText,url:request.url()})
    }
  })

  let stage='open game'
  try{
    const response=await page.goto(origin+'/zp/',{waitUntil:'domcontentloaded',timeout})
    assert.ok(response?.ok(),'The game page did not return a successful response')
    stage='start as a guest'
    // A cold guest gets an invitation after the launch module installs its gesture listener.
    await page.locator('#invite, #shutter').first().waitFor({state:'attached',timeout})
    if(await page.locator('#invite').isVisible())await page.touchscreen.tap(30,30)
    await page.locator('#loading').waitFor({state:'detached',timeout:180_000})
    if(await page.locator('#playCity').isVisible())await page.locator('#playCity').tap({timeout})
    if(await page.locator('#resume').isVisible())await page.locator('#resume').tap({timeout})
    assert.deepEqual(await page.request.get(origin+'/api/zp/account/session').then(r=>r.json()),{member:null})
    stage='open Photo Mode'
    const pauseMenu=page.locator('#settings[open]')
    // The game may ignore the menu button while the first camera flight owns input.
    // Recheck the menu between taps so a slow renderer can finish the flight.
    for(const deadline=Date.now()+timeout;Date.now()<deadline&&!await pauseMenu.isVisible();){
      await page.locator('#menuBtn').tap({timeout})
      try{await pauseMenu.waitFor({state:'visible',timeout:2_000})}catch(error){
        if(error.name!=='TimeoutError')throw error
      }
    }
    await pauseMenu.locator('#tab-transport').tap({timeout})
    await pauseMenu.locator('#photo').tap({timeout})
    stage='capture guest photo'
    await page.locator('#shutter').tap({timeout})
    stage='read the local photo album'
    await page.locator('#openPhotoGallery').tap({timeout})
    await page.locator('#photoGallery img').waitFor({state:'visible',timeout})
    assert.equal(await page.locator('#photoGallery output').textContent(),'1 / 1')
    const image=await page.locator('#photoGallery img').evaluate(async img=>{
      if(!img.src.startsWith('blob:'))return null
      const blob=await fetch(img.src).then(response=>response.blob())
      return {type:blob.type,size:blob.size}
    })
    assert.equal(image?.type,'image/png')
    assert.ok(image?.size>8,'The saved photo PNG is empty')
    if(failedScripts.length)console.warn(JSON.stringify({scriptFailures:failedScripts}))
    console.log('Guest entered the live game and captured one local photo.')
  }catch(error){
    const details=await page.evaluate(()=>({
      loading:document.querySelector('#loading')?.textContent,
      gallery:document.querySelector('#photoGallery')?.textContent,
      toast:document.querySelector('#toast')?.textContent,
      dialogs:[...document.querySelectorAll('dialog[open]')].map(dialog=>dialog.id),
      photoMode:document.querySelector('#photoPanel')?.checkVisibility(),
    })).catch(()=>undefined)
    console.error(JSON.stringify({stage,failedScripts,details}))
    throw error
  }
})
