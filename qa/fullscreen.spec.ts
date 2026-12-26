import test from 'node:test'
import assert from 'node:assert/strict'
import {fullscreenLabel,fullscreenSupported,inFullscreen,platform,shortcutHint,showFullscreenButton,toggleFullscreen} from '../src/fullscreen.ts'

const ua={
  mac:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  win:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  linux:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  ipad:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
}
test('platform prefers client hints, then navigator.platform, then the user agent',()=>{
  assert.equal(platform({userAgentData:{platform:'macOS'},platform:'Win32'},false),'mac')
  assert.equal(platform({userAgentData:{platform:'Windows'}},false),'windows')
  assert.equal(platform({userAgentData:{platform:'Linux'}},false),'linux')
  assert.equal(platform({userAgentData:{platform:''},platform:'MacIntel'},false),'mac')
  assert.equal(platform({platform:'Win32'},false),'windows')
  assert.equal(platform({platform:'Linux x86_64'},false),'linux')
  assert.equal(platform({userAgent:ua.mac},false),'mac')
  assert.equal(platform({userAgent:ua.win},false),'windows')
  assert.equal(platform({userAgent:ua.linux},false),'linux')
  assert.equal(platform({},false),'linux')
})

test('touch devices get no keyboard hint, even an iPad that reports a Mac',()=>{
  assert.equal(platform({platform:'MacIntel',userAgent:ua.ipad},true),'touch')
  assert.equal(platform({userAgentData:{platform:'Android'}},true),'touch')
  assert.equal(shortcutHint('touch'),'')
  assert.equal(fullscreenLabel('touch'),'Повноекранний режим')
})

test('hints pair the game key with the native browser shortcut',()=>{
  assert.equal(shortcutHint('mac'),'F · ⌃⌘F')
  assert.equal(shortcutHint('windows'),'F · F11')
  assert.equal(shortcutHint('linux'),'F · F11')
  assert.equal(fullscreenLabel('mac'),'Повноекранний режим (F · ⌃⌘F)')
  assert.equal(fullscreenLabel('windows'),'Повноекранний режим (F · F11)')
})

const request=()=>Promise.resolve()
const page=(over:object={})=>({fullscreenEnabled:true,fullscreenElement:null,documentElement:{requestFullscreen:request},...over})
test('the button shows only where fullscreen is possible and not yet active',()=>{
  assert.equal(showFullscreenButton(page()),true)
  // Safari before 16.4 exposes only the prefixed API.
  assert.equal(showFullscreenButton({webkitFullscreenEnabled:true,documentElement:{webkitRequestFullscreen:request}}),true)
  assert.equal(showFullscreenButton(page({fullscreenElement:{} as Element})),false)
  assert.equal(showFullscreenButton(page({webkitFullscreenElement:{} as Element})),false)
  assert.equal(inFullscreen(page({webkitFullscreenElement:{} as Element})),true)
  // iPhone Safari: no enabled flag and no request method on the page.
  assert.equal(showFullscreenButton({documentElement:{}}),false)
  assert.equal(fullscreenSupported(page({fullscreenEnabled:false})),false)
  assert.equal(fullscreenSupported(page({documentElement:{}})),false)
})

test('toggle enters, exits and falls back to the prefixed API',async()=>{
  const calls:string[]=[]
  const doc=(over:object)=>({documentElement:{},...over}) as unknown as Document
  await toggleFullscreen(doc({documentElement:{requestFullscreen:async()=>{calls.push('enter')}}}))
  await toggleFullscreen(doc({documentElement:{webkitRequestFullscreen:()=>{calls.push('webkit enter')}}}))
  await toggleFullscreen(doc({fullscreenElement:{},exitFullscreen:async()=>{calls.push('exit')}}))
  await toggleFullscreen(doc({webkitFullscreenElement:{},webkitExitFullscreen:()=>{calls.push('webkit exit')}}))
  assert.deepEqual(calls,['enter','webkit enter','exit','webkit exit'])
  await assert.rejects(toggleFullscreen(doc({})))
  await assert.rejects(toggleFullscreen(doc({documentElement:{requestFullscreen:()=>Promise.reject(new TypeError('denied'))}})))
})

test('fullscreen asks to hide browser controls without requiring landscape',async()=>{
  let options:FullscreenOptions|undefined
  await toggleFullscreen({documentElement:{requestFullscreen:async(o?:FullscreenOptions)=>{options=o}}} as Document)
  assert.equal(options?.navigationUI,'hide')
})
