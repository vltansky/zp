// Exercise the production bundle: the serialized worklet cannot depend on
// any helper introduced by minification. No real microphone is accessed.
import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {previewServer,relayServer,relayInit} from './servers.mjs'

const browser=await launch()
const errors=[]
let dev,relay
async function player(activated,desktop=false){
  const page=await browser.newPage(desktop?{viewport:{width:1366,height:800}}:{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  page.on('pageerror',error=>errors.push(error.message))
  const {script,arg}=relayInit(relay.port)
  await page.addInitScript(script,arg)
  // Playwright evaluation can itself grant activation. Exercise both possible
  // orders of the Play gesture and server welcome deterministically.
  await page.addInitScript(active=>{
    const ask=navigator.permissions.query.bind(navigator.permissions)
    navigator.permissions.query=what=>what.name==='microphone'?Promise.resolve(Object.assign(new EventTarget(),{state:'prompt'})):ask(what)
    window.played=0
    window.loudest=0
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.sampleRate===16000&&this.buffer.length===960&&this.buffer.getChannelData(0).some(v=>Math.abs(v)>.01)){
        window.played++
        window.loudest=Math.max(window.loudest,...this.buffer.getChannelData(0).map(Math.abs))
      }
      return start.apply(this,args)
    }

    Object.defineProperty(navigator,'userActivation',{value:{hasBeenActive:active}})
    navigator.mediaDevices.getUserMedia=async()=>{window.unexpectedMic=true;throw new Error('Unexpected mic request')}
  },activated)
  // A software renderer blocks the page for most of a second a frame, and the
  // relay needs steady speech. VOICE_NO_DRAW=1 keeps the game and skips the drawing.
  if(process.env.VOICE_NO_DRAW)await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype
    for(const key of Object.getOwnPropertyNames(gl))if(/^(draw(Arrays|Elements|RangeElements)|multiDraw)/.test(key))gl[key]=()=>{}
  })
  await page.goto(dev.game+'?qa&multiplayer=local&traffic=off'+(desktop?'&lang=en':''))
  await page.waitForFunction(()=>window.sim?.stats.frames>2&&window.citySocket?.readyState===1,null,{timeout:180000})
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext(),tone=ctx.createOscillator(),out=ctx.createMediaStreamDestination()
      tone.connect(out)
      tone.start()
      window.track=out.stream.getAudioTracks()[0]
      return out.stream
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
  await a.waitForFunction(()=>document.querySelector('#voiceListen').checked)
  assert.equal(await a.locator('#voiceMic').getAttribute('aria-pressed'),'false')
  const mic=a.locator('#voiceMic')
  const listen=b.locator('#voiceListen')
  // The box lives in the settings, behind the menu.
  const toggle=()=>b.evaluate(()=>document.querySelector('#voiceListen').click())
  assert.equal(await listen.isChecked(),false)
  await b.touchscreen.tap(180,405)
  await b.waitForFunction(()=>document.querySelector('#voiceListen').checked)
  assert.equal(await b.locator('#voiceMic').getAttribute('aria-pressed'),'false')
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),null)
  if(process.env.VOICE_SHOTS)await b.screenshot({path:process.env.VOICE_SHOTS+'-after.png'})
  await a.waitForFunction(()=>citySocket.readyState===1)
  await b.waitForFunction(()=>!!sim.ui.engine)
  await b.evaluate(()=>{
    const engine=sim.ui.engine,original=engine.speech.bind(engine)
    engine.speech=on=>{window.dipped=on;return original(on)}
  })
  await mic.tap()
  assert.ok(await b.evaluate(()=>document.querySelector('#place').getBoundingClientRect().bottom<=
    document.querySelector('#news').getBoundingClientRect().top),'the news covers street or district')
  await b.waitForFunction(()=>window.played>=3&&window.dipped)
  // The speaker learns that one person hears and sees the microphone move.
  await a.waitForFunction(()=>document.querySelector('#voiceMic').dataset.heard==='1')
  assert.ok(await a.evaluate(()=>+document.querySelector('#voiceMic').style.getPropertyValue('--level')>.5))
  if(process.env.VOICE_SHOTS)await a.screenshot({path:process.env.VOICE_SHOTS+'-talker.png'})
  const peak=await b.evaluate(()=>window.loudest)
  assert.ok(peak>.05&&peak<=.5,'loud test tone is limited before spatialization: '+peak)
  assert.equal(await b.evaluate(()=>!!window.track||!!window.unexpectedMic),false)
  assert.equal(await b.locator('#voiceHint').isVisible(),false)
  await b.locator('#voiceSpeaker.talking').waitFor()
  if(process.env.VOICE_SHOTS)await b.screenshot({path:process.env.VOICE_SHOTS+'-speaker.png'})
  await b.locator('#voiceSpeaker').tap()
  await b.locator('#voicePeople button').first().tap()
  await b.waitForFunction(()=>!window.dipped)
  const count=await b.evaluate(()=>window.played)
  await b.waitForTimeout(550)
  assert.equal(await b.evaluate(()=>window.played),count)
  // Reload the listener while the same guest is still transmitting.
  await b.reload()
  await b.locator('#voiceMic').waitFor({timeout:180000})
  await b.touchscreen.tap(180,405)
  await b.locator('#voiceSpeaker').tap()
  const unmute=b.locator('#voicePeople button').first()
  assert.equal(await unmute.textContent(),'Повернути голос')
  assert.equal(await b.evaluate(()=>window.played),0)
  await unmute.tap()
  await b.waitForFunction(()=>window.played>=3)
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-voice-mutes')),null)
  await b.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}})
  await b.locator('#voiceMic').tap()
  await b.waitForFunction(()=>document.querySelector('#voiceMic').textContent.includes('Говорити'))
  assert.equal(await listen.isChecked(),true)
  await toggle()
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),'off')
  await b.reload()
  await b.locator('#voiceMic').waitFor({timeout:180000})
  await b.touchscreen.tap(180,405)
  await b.waitForTimeout(1300)
  assert.equal(await listen.isChecked(),false)
  assert.equal(await b.evaluate(()=>!!window.unexpectedMic),false)
  await toggle()
  await b.waitForFunction(()=>document.querySelector('#voiceListen').checked)
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),'on')
  await b.reload()
  await b.locator('#voiceMic').waitFor({timeout:180000})
  await b.touchscreen.tap(180,405)
  await b.waitForFunction(()=>document.querySelector('#voiceListen').checked)
  assert.equal(await b.evaluate(()=>!!window.unexpectedMic),false)
  await toggle()
  assert.equal(await b.evaluate(()=>localStorage.getItem('zp-listen')),'off')
  await mic.tap()
  await a.waitForFunction(()=>window.track.readyState==='ended')
  assert.equal(await a.evaluate(()=>window.played),0)
  await a.close()
  await b.close()

  const desktop=await player(true,true)
  const key='Backquote',button=desktop.locator('#voiceMic')
  await desktop.waitForFunction(()=>document.querySelector('#voiceListen').checked)
  if(process.env.VOICE_SHOTS)await desktop.screenshot({path:process.env.VOICE_SHOTS+'-desktop.png'})
  await desktop.keyboard.press('KeyT')
  await desktop.locator('#message').waitFor()
  await desktop.keyboard.press(key)
  await desktop.keyboard.press('Escape')
  await desktop.keyboard.press('Control+Backquote')
  assert.equal(await desktop.evaluate(()=>!!window.track),false)
  // A tap stays live after release. A second tap stops capture.
  await desktop.keyboard.press(key)
  await desktop.locator('#voiceMic[aria-pressed=true]').waitFor()
  await desktop.waitForFunction(()=>document.querySelector('#voiceMic').textContent.includes('Nobody nearby hears you'))
  if(process.env.VOICE_SHOTS)await desktop.screenshot({path:process.env.VOICE_SHOTS+'-live.png'})
  await desktop.keyboard.press(key)
  await desktop.waitForFunction(()=>window.track.readyState==='ended')
  // Losing the window stops capture, and the player hears about it on return.
  await desktop.keyboard.press(key)
  await desktop.locator('#voiceMic[aria-pressed=true]').waitFor()
  await desktop.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await desktop.waitForFunction(()=>window.track.readyState==='ended')
  await desktop.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await desktop.waitForFunction(()=>document.body.textContent.includes('Your mic went off.'))
  // Key repeat must not toggle a held mic. Release ends capture after 450 ms.
  await desktop.keyboard.down(key)
  await desktop.locator('#voiceMic[aria-pressed=true]').waitFor()
  await desktop.waitForTimeout(550)
  await desktop.keyboard.down(key)
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  await desktop.keyboard.up(key)
  await desktop.waitForFunction(()=>window.track.readyState==='ended')
  assert.equal(await button.getAttribute('aria-pressed'),'false')
  assert.equal(await desktop.locator('#voiceListen').isChecked(),true)
  // The browser asks, the player closes the question, then allows the site in the settings.
  await desktop.evaluate(()=>{
    window.capture=navigator.mediaDevices.getUserMedia
    navigator.mediaDevices.getUserMedia=()=>new Promise((yes,no)=>{window.answer={yes:()=>window.capture().then(yes),no:why=>no(new DOMException(why,'NotAllowedError'))}})
  })
  const help=desktop.locator('#micHelp')
  await desktop.keyboard.press(key)
  await desktop.waitForFunction(()=>window.answer)
  assert.match(await help.textContent(),/Allow the microphone/)
  await desktop.evaluate(()=>window.answer.no('Permission dismissed'))
  await desktop.waitForFunction(()=>document.querySelector('#micHelp').textContent.includes('Press ~ again'))
  // The settings take the player to another window. The card waits for the return.
  await desktop.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert.equal(await help.isVisible(),true)
  // A cap answers only once its card has faded in. One press closes one card, and an event can stand first.
  await help.evaluate(card=>Promise.all(card.getAnimations().map(a=>a.finished)))
  for(let i=0;i<3&&await help.isVisible();i++)await desktop.keyboard.press('Backspace')
  assert.equal(await help.isVisible(),false)
  // A key let go while the browser asks keeps the answer and leaves the microphone off.
  await desktop.evaluate(()=>{window.answer=undefined})
  await desktop.keyboard.down(key)
  await desktop.waitForFunction(()=>window.answer)
  await desktop.waitForTimeout(550)
  await desktop.keyboard.up(key)
  assert.equal(await help.isVisible(),true)
  await desktop.evaluate(()=>window.answer.yes())
  await desktop.waitForFunction(()=>document.body.textContent.includes('Microphone allowed. Press ~ to talk.'))
  assert.equal(await desktop.evaluate(()=>window.track.readyState),'ended')
  assert.equal(await button.getAttribute('aria-pressed'),'false')
  assert.equal(await help.isVisible(),false)
  assert.deepEqual(errors,[])
  console.log('Nearby playback, saved listening, mobile mic, heard-by count, lost mic notice, refused access, desktop toggle and push-to-talk passed')
}finally{
  await browser.close()
  await relay?.stop()
  await dev?.stop()
}
