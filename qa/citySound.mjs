import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

const [file,picture='dist/city-sound.png']=process.argv.slice(2)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:file||undefined,hash:'from-entrance',viewport:{width:1280,height:800},console:true,frames:6})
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
  // Isolate the engine using the same running AudioContext. Sample actual
  // audio parameters after the transitions, without changing system volume.
  const mix=await page.evaluate(async()=>{
    const ui=sim.ui,a=ui.audio,engine=ui.engine
    const gains=[],pans=[]
    const gain=a.createGain,pan=a.createStereoPanner
    a.createGain=()=>{const n=gain.call(a);gains.push(n);return n}
    a.createStereoPanner=()=>{const n=pan.call(a);pans.push(n);return n}
    ui.engine=undefined
    try{
      const rain={left:1,right:0,sweep:1}
      const input={drive:true,audible:true,gear:2,skid:0,speed:18,throttle:0,shifting:false,
        pose:{x:0,y:0,z:0,roadContact:{rain}}}
      const step=async()=>{
        engine.frame(input,.05)
        await new Promise(r=>setTimeout(r,70))
      }
      await step()
      const left=pans[0].pan.value,blade=gains.at(-1),sweep=blade.gain.value
      rain.left=0;rain.right=1;rain.sweep=-1
      await step()
      const right=pans[0].pan.value,back=blade.gain.value
      input.outside=true
      await step()
      const outside=blade.gain.value
      input.audible=false
      await step()
      return {left,right,sweep,back,outside,muted:pans[0].pan.value,panners:pans.length}
    }finally{
      ui.engine=engine
      a.createGain=gain;a.createStereoPanner=pan
    }
  })
  console.log('rain mix',mix)
  assert.ok(mix.left<-.5&&mix.right>.5&&Math.abs(mix.muted)<.15&&mix.panners===1)
  assert.ok(mix.sweep>.005&&mix.back>.005&&mix.outside<.003)
  assert.deepEqual(errors,[])
})
