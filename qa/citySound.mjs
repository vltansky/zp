import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

const [file,picture='dist/city-sound.png']=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,hash:'from-entrance',viewport:{width:1280,height:800},console:true,frames:6,timeout:120000,setup:page=>page.setDefaultTimeout(120000)})
  await page.waitForFunction(()=>!sim.district.queue.length)
  await page.keyboard.press('c')
  await page.locator('#settings').waitFor()
  await page.screenshot({path:picture})
  assert.equal(await page.locator('#citySound').isChecked(),false)
  assert.equal(await page.evaluate(()=>!!sim.ui.ambience),false)
  // Monitor only the generated audio inside this isolated page, without
  // opening a microphone or changing system, radio or engine volume.
  await page.evaluate(()=>{
    const connect=GainNode.prototype.connect
    GainNode.prototype.connect=function(destination,...args){
      if(destination===this.context.destination){
        window.meter=this.context.createAnalyser()
        connect.call(this,window.meter)
      }
      return connect.call(this,destination,...args)
    }
    window.peak=()=>{
      const values=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(values)
      return Math.max(...values)
    }
  })
  await page.locator('#citySound').check()
  await page.waitForFunction(()=>sim.ui.ambience?.audio.state==='running')
  assert.equal(await page.evaluate(()=>peak()),0)
  await page.keyboard.press('c')
  const level=async audible=>{
    await page.waitForFunction(a=>a?peak()>.0002:peak()<.000001,audible)
    console.log(audible?'active':'quiet',await page.evaluate(()=>peak()))
  }
  await level(true)
  await page.locator('#theme').click()
  await level(false)
  await page.locator('#theme').click()
  await level(true)
  await page.keyboard.press('c')
  await level(false)
  await page.evaluate(()=>{window.previous=sim.ui.ambience.audio})
  await page.locator('#citySound').uncheck()
  await page.waitForFunction(()=>!sim.ui.ambience&&window.previous.state==='closed')
  assert.equal(await page.locator('#sound').isChecked(),false)
  assert.deepEqual(errors,[])
})
