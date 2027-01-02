import assert from 'node:assert/strict'
import test from 'node:test'
import {importSource} from './mount.mjs'

// Node has no page worker, so these run on the plain timer behind it.
// A page that can be hidden: no animation callbacks there, as in a real tab.
const page=Object.assign(new EventTarget(),{hidden:false})
const frames=new Map<number,(now:number)=>void>()
let asked=0
Object.assign(globalThis,{document:page,
  requestAnimationFrame:(run:(now:number)=>void)=>{frames.set(++asked,run);return asked},
  cancelAnimationFrame:(id:number)=>frames.delete(id)})
const show=(hidden:boolean)=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'))}
const paint=()=>{const due=[...frames.values()];frames.clear();for(const run of due)run(performance.now())}
const pause=()=>new Promise(resolve=>setTimeout(resolve,60))
const {loadingFrame}=await importSource(`export {loadingFrame} from './src/hiddenLoad.ts'`)

test('a visible tab draws the loading city on animation frames alone',async()=>{
  let drawn=0
  loadingFrame(()=>drawn++)
  await pause()
  assert.equal(drawn,0)
  paint()
  assert.equal(drawn,1)
})

test('loading goes on when the tab is hidden before or during a frame, once per frame',async()=>{
  let drawn=0
  loadingFrame(()=>drawn++)
  show(true)
  await pause()
  assert.equal(drawn,1)
  loadingFrame(()=>drawn++)
  show(false);show(true)
  await pause()
  paint()
  assert.equal(drawn,2)
  show(false)
})

test('the frame that opens the city waits for the player',async()=>{
  show(true)
  let drawn=0
  loadingFrame(()=>drawn++,true)
  await pause()
  assert.equal(drawn,0)
  show(false);paint()
  assert.equal(drawn,1)
})

test('older Safari keeps building in a hidden tab without a timer',async t=>{
  const {resumeLater}=await importSource(`export {resumeLater} from './src/startupWork.ts'`)
  t.mock.timers.enable({apis:['setTimeout']})
  show(true)
  await resumeLater()
  show(false)
})
