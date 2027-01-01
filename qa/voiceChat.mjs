// Exercise the production bundle: the serialized worklet cannot depend on
// any helper introduced by minification. No real microphone is accessed.
import assert from 'node:assert/strict'
import {launch} from './harness.mjs'
import {previewServer,relayServer,relayInit} from './servers.mjs'

const browser=await launch()
const errors=[]
let dev,relay
async function player(){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  page.on('pageerror',error=>errors.push(error.message))
  const {script,arg}=relayInit(relay.port)
  await page.addInitScript(script,arg)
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
  await page.locator('.cityVoice').first().tap()
  assert.equal(await page.evaluate(()=>!!window.track),false)
  return page
}
try{
  dev=await previewServer()
  relay=await relayServer({origins:[dev.url]})
  const a=await player(),b=await player()
  const mic=a.locator('.cityVoice').last()
  await mic.tap()
  await b.waitForFunction(()=>window.played>=3)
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
