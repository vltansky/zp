import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,jumpTo,shot} from './harness.mjs'
import {gpuMemory} from './gpuMemory.mjs'

// GPU allocations of the phone profile: `node qa/mobileMemory.mjs [dir] [file]`.
// iOS kills a tab that outgrows the shared page and GPU memory, so no single
// texture or renderbuffer may grow past the caps below at 390x844, DPR 3.
// The sky once became a 2048 cube with six 2048 depth buffers and two 1024
// half-float PMREM cubes, 350 MB in all. `dir` saves the two views it visits.
const dir=process.argv[2],file=process.argv[3]
const textureCap=40*2**20
// Offscreen buffers may match the drawing buffer or the 1024 mobile shadow map.
const sideCap=1024
const views=[['home'],['damba']]

const report=await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,query:'qa&reference&mobile=1',init:gpuMemory,
    viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3,timeout:240_000})
  await settle(page,{timeout:240_000})
  const shots=[]
  for(const [place] of views){
    await jumpTo(page,place,undefined,{timeout:240_000})
    shots.push(await shot(page,dir,'phone-'+place))
  }
  const gpu=await page.evaluate(()=>{
    const {textures,buffers}=window.__gpu,gl=sim.renderer.getContext()
    const list=[...textures.values()].map(r=>({size:r.size,bytes:[...r.levels.values()].reduce((s,b)=>s+b,0)}))
    return {drawing:[gl.drawingBufferWidth,gl.drawingBufferHeight],
      textures:list.sort((a,b)=>b.bytes-a.bytes),buffers:[...buffers.values()].sort((a,b)=>b.bytes-a.bytes),
      textureBytes:list.reduce((s,r)=>s+r.bytes,0),bufferBytes:[...buffers.values()].reduce((s,r)=>s+r.bytes,0)}
  })
  const original=page.url()
  // Exercise the real browser event and navigation. The original textures
  // cannot be restored because uploadOnce releases the source canvases.
  await page.evaluate(()=>sim.renderer.getContext().getExtension('WEBGL_lose_context').loseContext())
  const retry=page.locator('#lost button')
  await retry.waitFor({timeout:5000})
  assert.equal(await retry.innerText(),'Запустити з нижчою якістю')
  await retry.click()
  await page.waitForURL(/graphics=low/)
  await page.waitForFunction(()=>window.sim?.stats.frames>3,null,{timeout:120000})
  assert.deepEqual(await page.evaluate(()=>[sim.sky.quality,sim.renderer.capabilities.maxTextureSize,
    sim.renderer.getContext().isContextLost(),!!document.getElementById('lost')]),[0,256,false,false])
  // Reopen the original link in this tab. file: pages cannot strip
  // the query using replaceState, so navigate like a player using a bookmark.
  await page.evaluate(()=>sim.renderer.getContext().getExtension('WEBGL_lose_context').loseContext())
  await retry.waitFor({timeout:5000})
  await page.goto(original,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.sim?.stats.frames>3,null,{timeout:120000})
  assert.deepEqual(await page.evaluate(()=>[sim.sky.quality,sim.renderer.capabilities.maxTextureSize,
    sim.renderer.getContext().isContextLost(),location.search.includes('graphics')]),[0,256,false,false])
  return {errors,shots:shots.filter(Boolean),...gpu}
},{args:['--enable-precise-memory-info']})

const MB=b=>+(b/2**20).toFixed(1)
console.log(JSON.stringify({textureMB:MB(report.textureBytes),renderbufferMB:MB(report.bufferBytes),drawing:report.drawing,
  largestTextures:report.textures.slice(0,6).map(t=>t.size+' '+MB(t.bytes)+' MB'),
  largestBuffers:report.buffers.slice(0,6).map(b=>b.w+'x'+b.h+' '+MB(b.bytes)+' MB'),shots:report.shots},null,1))
assert.deepEqual(report.errors,[],'page errors')
// Many small vehicle textures and street atlases can exhaust a tab even
// when every individual texture passes the size checks.
assert.ok(report.textureBytes+report.bufferBytes<256*2**20,'phone texture and renderbuffer budget')
const side=Math.max(sideCap,...report.drawing)
const wide=report.textures.filter(t=>t.bytes>textureCap)
assert.deepEqual(wide.map(t=>t.size+' '+MB(t.bytes)+' MB'),[],'mobile textures above '+MB(textureCap)+' MB')
assert.deepEqual(report.textures.filter(t=>t.size.endsWith(' cube')&&parseInt(t.size)>512).map(t=>t.size),[],'phone cube faces stay within 512 px')
const tall=report.buffers.filter(b=>Math.max(b.w,b.h)>side)
assert.deepEqual(tall.map(b=>b.w+'x'+b.h),[],'mobile renderbuffers wider than '+side+' px')
console.log('mobile memory ok')
