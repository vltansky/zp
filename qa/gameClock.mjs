import {withBrowser,openGame} from './harness.mjs'
import assert from 'node:assert/strict'

// `qa-clock` exposes window.sim without the exact `qa` key, which freezes
// the clock for screenshots.
const [file]=process.argv.slice(2)
const minute=()=>Math.round(sim.sky.hour*60)
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file:file||undefined,query:'qa-clock',hash:'from-entrance',viewport:{width:1280,height:800},console:true,frames:6,timeout:120000,setup:page=>page.setDefaultTimeout(120000)})
  await page.waitForFunction(()=>!sim.district.queue.length)
  const start=await page.evaluate(minute)
  await page.waitForTimeout(22000)
  assert.equal(await page.evaluate(minute),start,'a curated link view keeps its hour until the player moves')
  await page.keyboard.down('KeyW');await page.waitForTimeout(800);await page.keyboard.up('KeyW')
  const moved=Date.now()
  await page.waitForFunction(s=>Math.round(sim.sky.hour*60)===s+1,start,{timeout:30000})
  const seconds=(Date.now()-moved)/1000
  console.log('one game minute after',seconds.toFixed(1),'s')
  assert.ok(seconds>15&&seconds<25)
  assert.equal(await page.evaluate(()=>document.querySelector('#weatherClock').textContent),
    await page.evaluate(s=>{const m=s+1;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')},start))
  await page.keyboard.press('c')
  await page.locator('#settings').waitFor()
  const paused=await page.evaluate(minute)
  await page.waitForTimeout(22000)
  assert.equal(await page.evaluate(minute),paused,'open settings pause the clock')
  assert.deepEqual(errors,[])
})
