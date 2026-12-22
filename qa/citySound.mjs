import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

const [file,picture='dist/city-sound.png']=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:file||undefined,hash:'from-entrance',viewport:{width:1280,height:800},console:true,frames:6,timeout:120000,setup:page=>page.setDefaultTimeout(120000)})
  // Browsers only let audio start from a gesture, so city sound is on by
  // default but must not exist before the first key or pointer press.
  assert.equal(await page.evaluate(()=>!!sim.ui.ambience),false)
  // Monitor only the generated audio inside this isolated page, without
  // opening a microphone or changing system, radio or engine volume.
  await page.evaluate(()=>{
    const meters=new Map()
    const connect=GainNode.prototype.connect
    GainNode.prototype.connect=function(destination,...args){
      if(destination===this.context.destination){
        const meter=this.context.createAnalyser()
        meters.set(this.context,meter)
        connect.call(this,meter)
      }
      return connect.call(this,destination,...args)
    }
    window.peak=(context=sim.ui.ambience.audio)=>{
      const meter=meters.get(context)
      const values=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(values)
      return Math.max(...values.map(Math.abs))
    }
  })
  await page.keyboard.press('c')
  await page.locator('#settings').waitFor()
  assert.equal(await page.locator('#citySound').isChecked(),true)
  await page.waitForFunction(()=>sim.ui.ambience?.audio.state==='running')
  await page.screenshot({path:picture})
  const level=async audible=>{
    await page.waitForFunction(a=>a?peak()>.0002:peak()<.000001,audible)
    console.log(audible?'active':'quiet',await page.evaluate(()=>peak()))
  }
  await level(false)
  await page.keyboard.press('c')
  await level(true)
  const loud=await page.evaluate(async()=>{
    let top=0
    for(let i=0;i<40;i++){top=Math.max(top,peak());await new Promise(r=>setTimeout(r,50))}
    return top
  })
  console.log('peak over 2 s',loud)
  assert.ok(loud<.9,'the mix stays under the soft clip')
  await page.keyboard.press('c')
  await level(false)
  await page.evaluate(()=>{window.previous=sim.ui.ambience.audio})
  await page.locator('#citySound').uncheck()
  await page.waitForFunction(()=>!sim.ui.ambience&&window.previous.state==='closed')
  await page.locator('#citySound').check()
  await page.waitForFunction(()=>sim.ui.ambience?.audio.state==='running')
  await page.keyboard.press('c')
  await level(true)
  // The engine is on by default as well. On foot it stays silent.
  assert.equal(await page.locator('#sound').isChecked(),true)
  assert.ok(await page.evaluate(()=>!!sim.ui.engine))
  assert.equal(await page.evaluate(()=>peak(sim.ui.audio)),0)
  await page.evaluate(()=>{sim.player.drive=true})
  await page.waitForFunction(()=>peak(sim.ui.audio)>.003&&peak()>.003)
  console.log('in car',await page.evaluate(()=>({engine:peak(sim.ui.audio),city:peak()})))
  assert.deepEqual(errors,[])
})
