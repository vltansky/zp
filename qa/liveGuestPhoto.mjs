// Plays the live game as a new guest on a phone and saves one photo.
// Exit 1: the game is broken. Exit 3: Cloudflare challenged this machine, so
// the run says nothing about the game. ZP_LIVE_EVIDENCE=<dir> keeps a
// screenshot and a Playwright trace of a run that did not pass.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {withBrowser,visitor,passLobby} from './harness.mjs'

const origin=new URL(process.env.ZP_LIVE_ORIGIN??'https://www.vltansky.com').origin
const timeout=45_000
const evidence=process.env.ZP_LIVE_EVIDENCE
let blocked=false

await withBrowser(async browser=>{
  const page=await browser.newPage({
    viewport:{width:390,height:844},
    hasTouch:true,
    isMobile:true,
    userAgent:visitor.userAgent,
    reducedMotion:'reduce',
  })
  // No frames: recording them starves the software WebGL runner.
  if(evidence)await page.context().tracing.start({snapshots:true,screenshots:false})
  await page.addInitScript(visitor.init)
  // Refused files, with the headers that say who refused them and for how long.
  const failures=[]
  let requests=0
  const own=url=>url.startsWith(origin+'/zp')
  const refusal=response=>{
    const headers=Object.entries(response.headers()).filter(([name])=>/^(retry-after|server|via|age|cf-|x-cache|x-wix-request-id)/.test(name))
    return {status:response.status(),type:response.request().resourceType(),url:response.url(),headers:Object.fromEntries(headers)}
  }
  page.on('request',request=>{if(own(request.url()))requests++})
  page.on('response',response=>{if(response.status()>=400&&own(response.url()))failures.push(refusal(response))})
  page.on('requestfailed',request=>{
    // The game cancels some of its own downloads, and a page left on purpose cancels the rest.
    const error=request.failure()?.errorText
    if(error!=='net::ERR_ABORTED'&&own(request.url()))failures.push({error,type:request.resourceType(),url:request.url()})
  })
  const started=Date.now(),timings={}
  const reached=name=>{timings[name]=Math.round((Date.now()-started)/100)/10}

  // Dispatch the same button handler after checking that players can reach it.
  // Playwright's input stability wait can starve on this software WebGL runner.
  async function activate(selector){
    const button=page.locator(selector)
    await button.waitFor({state:'visible',timeout})
    assert.equal(await button.evaluate(element=>{
      if(element.disabled||!element.checkVisibility())return false
      element.click()
      return true
    }),true,selector+' was unavailable')
  }

  let stage='open game'
  try{
    const response=await page.goto(origin+'/zp/',{waitUntil:'domcontentloaded',timeout})
    console.log('Game page HTTP status:',response?.status())
    assert.ok(response?.ok(),'The game page answered with HTTP '+response?.status())
    stage='start as a guest'
    await page.locator('#lobby .open .go').waitFor({timeout})
    await passLobby(page)
    await page.locator('#loading').waitFor({state:'detached',timeout:180_000})
    if(await page.locator('#playCity').isVisible())await activate('#playCity')
    if(await page.locator('#resume').isVisible())await activate('#resume')
    reached('street')
    // The menu and Photo Mode exist only once the whole city has loaded.
    stage='load the city'
    await page.waitForFunction(()=>document.querySelector('#menuBtn')&&!document.querySelector('#cityProgress'),null,{timeout:240_000,polling:500})
    reached('city')
    stage='open Photo Mode'
    // The car choice covers the menu, now or a few frames later. Leave it with
    // its own button. Check and click in one step: a second click on the menu
    // button would close the menu again.
    for(const deadline=Date.now()+timeout;Date.now()<deadline;){
      if(await page.evaluate(()=>{
        if(document.querySelector('#settings[open]'))return true
        const button=document.querySelector('#arrivalSetup[open] .next')??document.querySelector('#menuBtn')
        if(button&&!button.disabled&&button.checkVisibility({visibilityProperty:true}))button.click()
        return false
      }))break
      await page.waitForTimeout(1_000)
    }
    reached('menu')
    await activate('#settings[open] #tab-transport')
    await activate('#settings[open] #photo')
    stage='capture guest photo'
    await activate('#shutter')
    stage='read the local photo album'
    await page.waitForFunction(()=>!document.querySelector('#openPhotoGallery')?.disabled,null,{timeout})
    await activate('#openPhotoGallery')
    await page.locator('#photoGallery img').waitFor({state:'visible',timeout})
    assert.equal(await page.locator('#photoGallery output').textContent(),'1 / 1')
    const image=await page.locator('#photoGallery img').evaluate(async img=>{
      if(!img.src.startsWith('blob:'))return null
      const blob=await fetch(img.src).then(response=>response.blob())
      return {type:blob.type,size:blob.size}
    })
    assert.equal(image?.type,'image/png')
    assert.ok(image?.size>8,'The saved photo PNG is empty')
    if(failures.length)console.warn(JSON.stringify({failures}))
    console.log('Guest entered the live game and captured one local photo.',JSON.stringify({requests,timings}))
  }catch(error){
    const details=await page.evaluate(()=>({
      url:location.pathname+location.search,
      cityProgress:document.querySelector('#cityProgress')?.textContent,
      menu:!!document.querySelector('#menuBtn'),
      loading:document.querySelector('#loading')?.textContent,
      gallery:document.querySelector('#photoGallery')?.textContent,
      toast:document.querySelector('#toast')?.textContent,
      dialogs:[...document.querySelectorAll('dialog[open]')].map(dialog=>dialog.id),
      photoMode:document.querySelector('#photoPanel')?.checkVisibility(),
    })).catch(()=>undefined)
    console.error(JSON.stringify({stage,requests,timings,failures,details}))
    if(evidence){
      mkdirSync(evidence,{recursive:true})
      // Losing the evidence must not replace the failure it explains.
      await page.screenshot({path:join(evidence,'screen.png'),timeout}).catch(e=>console.error('No screenshot:',e.message))
      await page.context().tracing.stop({path:join(evidence,'trace.zip')}).catch(e=>console.error('No trace:',e.message))
    }
    blocked=failures.some(f=>f.headers?.['cf-mitigated']==='challenge')
    if(!blocked)throw error
    console.error('Cloudflare challenged this machine:',error.message)
  }
})
if(blocked)process.exitCode=3
