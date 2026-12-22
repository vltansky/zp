import assert from 'node:assert/strict'
import {withBrowser,openGame,settle,jumpTo,shot} from './harness.mjs'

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

function instrument(){
  // Bytes per texel of the sized formats Three allocates.
  const texel={6408:4,32856:4,6407:3,32849:3,35907:4,33326:4,34836:16,34842:8,34843:6,33327:8,33325:2,6403:1,33321:1,33323:2,35898:4,33189:2,33190:4,36012:4,35056:4,36013:8,36194:2,6409:1,6410:2,6406:1}
  const P=WebGL2RenderingContext.prototype,textures=new Map(),buffers=new Map()
  const binding=(gl,t)=>gl.getParameter(t===gl.TEXTURE_2D?gl.TEXTURE_BINDING_2D:t===gl.TEXTURE_2D_ARRAY?gl.TEXTURE_BINDING_2D_ARRAY:t===gl.TEXTURE_3D?gl.TEXTURE_BINDING_3D:gl.TEXTURE_BINDING_CUBE_MAP)
  const face=t=>t>=34069&&t<=34074
  // Each record holds the bytes of every level and face uploaded so far.
  const add=(tex,key,bytes,size)=>{if(!tex)return;const r=textures.get(tex)??{levels:new Map(),size:''};r.levels.set(key,bytes);if(size)r.size=size;textures.set(tex,r)}
  const storage2D=P.texStorage2D
  P.texStorage2D=function(t,levels,f,w,h){
    const faces=t===this.TEXTURE_CUBE_MAP?6:1,tex=binding(this,t)
    textures.delete(tex)
    for(let l=0;l<levels;l++)add(tex,'s'+l,Math.max(1,w>>l)*Math.max(1,h>>l)*faces*(texel[f]??4),w+'x'+h+(faces>1?' cube':''))
    return storage2D.apply(this,arguments)
  }
  const storage3D=P.texStorage3D
  P.texStorage3D=function(t,levels,f,w,h,d){
    const tex=binding(this,t)
    textures.delete(tex)
    for(let l=0;l<levels;l++)add(tex,'s'+l,Math.max(1,w>>l)*Math.max(1,h>>l)*(t===this.TEXTURE_3D?Math.max(1,d>>l):d)*(texel[f]??4),w+'x'+h+'x'+d)
    return storage3D.apply(this,arguments)
  }
  const image2D=P.texImage2D
  P.texImage2D=function(t,level,f,...a){
    let w,h
    if(a.length>=6){w=a[0];h=a[1]}else{const s=a.at(-1);w=s?.width??s?.videoWidth;h=s?.height??s?.videoHeight}
    if(w&&h)add(binding(this,face(t)?this.TEXTURE_CUBE_MAP:t),t+':'+level,w*h*(texel[f]??4),level?'':w+'x'+h+(face(t)?' cube':''))
    return image2D.apply(this,[t,level,f,...a])
  }
  const image3D=P.texImage3D
  P.texImage3D=function(t,level,f,w,h,d){add(binding(this,t),'3:'+level,w*h*d*(texel[f]??4),level?'':w+'x'+h+'x'+d);return image3D.apply(this,arguments)}
  const generate=P.generateMipmap
  // Immutable storage already includes the mip chain. Only estimate it
  // for mutable images, or large atlases count their lower levels twice.
  P.generateMipmap=function(t){const r=textures.get(binding(this,t));if(r&&!r.levels.has('s0')&&!r.levels.has('mips'))r.levels.set('mips',[...r.levels.values()].reduce((s,b)=>s+b,0)/3);return generate.apply(this,arguments)}
  const drop=P.deleteTexture
  P.deleteTexture=function(t){textures.delete(t);return drop.apply(this,arguments)}
  const storage=P.renderbufferStorage
  P.renderbufferStorage=function(t,f,w,h){buffers.set(this.getParameter(this.RENDERBUFFER_BINDING),{w,h,bytes:w*h*(texel[f]??4)});return storage.apply(this,arguments)}
  const multisample=P.renderbufferStorageMultisample
  P.renderbufferStorageMultisample=function(t,s,f,w,h){buffers.set(this.getParameter(this.RENDERBUFFER_BINDING),{w,h,bytes:w*h*(texel[f]??4)*Math.max(1,s)});return multisample.apply(this,arguments)}
  const dropBuffer=P.deleteRenderbuffer
  P.deleteRenderbuffer=function(r){buffers.delete(r);return dropBuffer.apply(this,arguments)}
  window.__gpu={textures,buffers}
}

const report=await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{file,query:'qa&reference&mobile=1',init:instrument,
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
