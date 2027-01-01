// Exercise the production bundle: the serialized worklet cannot depend on
// any helper introduced by minification. No real microphone is accessed.
import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {previewServer,relayServer,relayInit} from './servers.mjs'

const browser=await launch()
const errors=[]
let dev,relay
async function player(activated){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  page.on('pageerror',error=>errors.push(error.message))
  const {script,arg}=relayInit(relay.port)
  await page.addInitScript(script,arg)
  // Playwright evaluation can itself grant activation. Exercise both possible
  // orders of the Play gesture and server welcome deterministically.
  await page.addInitScript(active=>{
    Object.defineProperty(navigator,'userActivation',{value:{hasBeenActive:active}})
    navigator.mediaDevices.getUserMedia=async()=>{window.unexpectedMic=true;throw new Error('Unexpected mic request')}
  },activated)
  await page.goto(dev.game+'?qa&multiplayer=local&traffic=off')
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&window.citySocket?.readyState===1,null,{timeout:180000})
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(),tone=ctx.createOscillator(),out=ctx.createMediaStreamDestination()
      tone.connect(out)
      tone.start()
      window.track=out.stream.getAudioTracks()[0]
      return out.stream
    }
    window.played=0
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.sampleRate===16000&&this.buffer.length===960&&this.buffer.getChannelData(0).some(v=>Math.abs(v)>.01))window.played++
      return start.apply(this,args)
    }
  })
  await page.locator('#voiceMic').waitFor()
  assert.equal(await page.evaluate(()=>!!window.track||!!window.unexpectedMic),false)
  return page
}
try{
  dev=await previewServer()
  relay=await relayServer({origins:[dev.url]})
  const a=await player(true),b=await player(false)
  await a.locator('#voiceListen[aria-pressed=true]').waitFor()
  assert.equal(await a.locator('#voiceMic').getAttribute('aria-pressed'),'false')
  const mic=a.locator('#voiceMic')
  const listen=b.locator('#voiceListen')
  assert.equal(await listen.getAttribute('aria-pressed'),'false')
  await b.touchscreen.tap(180,405)
  await b.locator('#voiceListen[aria-pressed=true]').waitFor()
  assert.equal(await b.locator('#voiceMic').getAttribute('aria-pressed'),'false')
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),null)
  if(process.env.VOICE_SHOTS)await b.screenshot({path:process.env.VOICE_SHOTS+'-after.png'})
  await a.waitForFunction(()=>citySocket.readyState===1)
  await mic.tap()
  assert.ok(await b.evaluate(()=>document.querySelector('#place').getBoundingClientRect().bottom<=
    document.querySelector('#phoneChat').getBoundingClientRect().top),'voice buttons cover street or district')
  await b.waitForFunction(()=>window.played>=3)
  assert.equal(await b.evaluate(()=>!!window.track||!!window.unexpectedMic),false)
  assert.equal(await b.locator('#voiceHint').isVisible(),false)
  await b.locator('#voiceSpeaker.talking').waitFor()
  if(process.env.VOICE_SHOTS)await b.screenshot({path:process.env.VOICE_SHOTS+'-speaker.png'})
  await b.locator('#voiceSpeaker').tap()
  await b.locator('#voicePeople button').first().tap()
  await b.waitForTimeout(300)
  const count=await b.evaluate(()=>window.played)
  await b.waitForTimeout(550)
  assert.equal(await b.evaluate(()=>window.played),count)
  await b.locator('#voiceSpeaker').tap()
  await b.locator('#voicePeople button').first().tap()
  await b.waitForFunction(n=>window.played>n,count)
  await b.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
  await b.locator('#voiceMic').tap()
  await b.waitForFunction(()=>document.querySelector('#voiceMic').textContent.includes('Говорити'))
  assert.equal(await b.locator('#voiceListen').getAttribute('aria-pressed'),'true')
  await listen.tap()
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),'off')
  await b.reload()
  await listen.waitFor()
  await b.touchscreen.tap(180,405)
  await b.waitForTimeout(1300)
  assert.equal(await listen.getAttribute('aria-pressed'),'false')
  assert.equal(await b.evaluate(()=>!!window.unexpectedMic),false)
  await listen.tap()
  await b.locator('#voiceListen[aria-pressed=true]').waitFor()
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),'on')
  await b.reload()
  await b.locator('#voiceListen').waitFor()
  await b.touchscreen.tap(180,405)
  await b.locator('#voiceListen[aria-pressed=true]').waitFor()
  assert.equal(await b.evaluate(()=>!!window.unexpectedMic),false)
  await b.locator('#voiceListen').tap()
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),'off')
  await mic.tap()
  await a.waitForFunction(()=>window.track.readyState==='ended')
  assert.equal(await a.evaluate(()=>window.played),0)
  assert.deepEqual(errors,[])
  console.log('Nearby speech played in the built mobile game and the microphone stopped')
}finally{
  await browser.close()
  await relay?.stop()
  await dev?.stop()
}
