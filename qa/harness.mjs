// Shared Chrome harness for scripts that drive the standalone game in ?qa mode.
// Usage:
//   import {withBrowser,openGame,settle,shot} from './harness.mjs'
//   await withBrowser(async browser=>{
//     const {page,errors}=await openGame(browser,{hash:'sobornyi-mac-drive',viewport:{width:980,height:680}})
//     // init: addInitScript before load; setup(page): routes/handlers; frames:false skips the start wait
//     await settle(page)
//     ...asserts against window.sim...
//     assert.deepEqual(errors,[])
//   })
import {createServer} from 'node:http'
import {createReadStream,existsSync} from 'node:fs'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdir,readFile,readdir,stat} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
export const standalone=join(root,'dist/Zaporizhzhia.html')

// SwiftShader keeps WebGL 2 available headless. Without the two throttling
// flags a backgrounded page stops advancing frames and every settle() times out.
export const chromeArgs=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']

// throttle:true keeps Chrome's default timer throttling, for frame-rate and
// cadence measurements whose baselines were recorded without the two flags.
function chromeConfig({args=[],throttle=false,...options}={}){
  const base=throttle?chromeArgs.slice(0,1):chromeArgs
  const executablePath=process.env.ZP_CHROME_PATH
  const config={channel:'chrome',headless:true,...options,args:[...base,...args]}
  if(!options.channel&&!options.executablePath){
    if(executablePath)config.executablePath=executablePath
    else if(process.platform==='linux'&&!existsSync('/opt/google/chrome/chrome')&&existsSync('/usr/bin/chromium'))
      config.executablePath='/usr/bin/chromium'
  }
  return config
}

export function launch(options){
  return chromium.launch(chromeConfig(options))
}

// Installation is disabled in private Playwright contexts. Use a new temporary profile.
export function launchProfile(options){
  return chromium.launchPersistentContext('',chromeConfig(options))
}

// Inspect the actual game context. Chrome can silently fall back to CPU rendering.
export async function rendererInfo(page){
  const renderer=await page.evaluate(()=>{
    const gl=sim.renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
    return debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):null
  })
  const software=renderer===null?null:/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer)
  return {renderer,software,browser:page.context().browser()?.version()}
}

// Without ?qa the page keeps robots waiting for a gesture (src/launchPolicy.ts),
// and headless Chrome names itself in the user agent. Spread this into openGame
// to load the plain page as a person. Set zp-played as well to skip the gesture.
export const visitor={
  userAgent:'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  init:()=>{
    Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false})
    // Headless Chrome speaks English, and the scripts read Ukrainian texts.
    try{if(!localStorage.getItem('zp-lang'))localStorage.setItem('zp-lang','uk')}catch{/* A page without storage. */}
    // Hiding webdriver would count this check as a player in src/telemetry.ts.
    // Label it after the request, so the site still serves the plain shared URL.
    const url=new URL(location.href)
    if(url.searchParams.has('telemetry'))return
    if(url.origin!=='https://mistoua.com'&&!/^(www\.)?vltansky\.com$/.test(url.hostname))return
    url.searchParams.set('telemetry','automation')
    history.replaceState(history.state,'',url.href)
  }
}

// Heavy multi-view scenes on four-core Linux SwiftShader can take several
// minutes to settle; keep a generous timeout there without slowing passing runs.
const software=process.platform==='linux'
export const patience=software?300_000:60_000
// A script's own shorter limit was measured on a graphics card, so it must not cut the wait on a runner.
const atLeast=ms=>software&&ms!==undefined?Math.max(ms,patience):ms

// Closes the browser even when an assertion throws, so a failed check never leaves Chrome running.
// When qa/run.mjs provides a shared browser server (ZP_QA_WS_ENDPOINT) and the
// caller needs default launch flags, connect to it to skip cold Chrome startup.
export async function withBrowser(fn,options){
  const ws=process.env.ZP_QA_WS_ENDPOINT
  const canShare=ws&&(!options||(!options.args?.length&&!options.throttle&&!options.channel&&!options.executablePath&&options.headless!==false))
  const browser=canShare?await chromium.connect(ws):await launch(options)
  try{return await fn(browser)}finally{await browser.close()}
}

// Inputs of build.mjs. A file under these newer than the standalone means the
// check would run against stale code, which passes or fails for the wrong reason.
const inputs=['src','assets','data','index.html','build.mjs','cityPayload.mjs','indexedPayload.mjs','payloadCache.mjs','aerialPreview.mjs','openingCity.mjs','browserTarget.mjs','inlineWorker.mjs']
async function newest(path){
  const info=await stat(path).catch(()=>undefined)
  if(!info)return 0
  if(!info.isDirectory())return info.mtimeMs
  const entries=await readdir(path,{withFileTypes:true})
  let latest=info.mtimeMs
  for(const e of entries)if(!e.name.startsWith('.'))latest=Math.max(latest,await newest(join(path,e.name)))
  return latest
}

// True when an input of the build is newer than `output`.
export async function staleBuild(output){
  const built=(await stat(output).catch(()=>undefined))?.mtimeMs??0
  let latest=0
  for(const input of inputs)latest=Math.max(latest,await newest(join(root,input)))
  return latest>built
}

// Rebuilds dist/Zaporizhzhia.html (about a second) when any input changed since
// the last build. Set ZP_NO_REBUILD=1 to test exactly the file on disk.
export async function freshStandalone(){
  if(process.env.ZP_NO_REBUILD==='1')return standalone
  if(await staleBuild(standalone)){
    console.error('qa/harness: standalone is older than sources, rebuilding')
    execFileSync(process.execPath,['build.mjs'],{cwd:root,stdio:['ignore','ignore','inherit']})
  }
  return standalone
}

// Hash of the standalone under test, so a report names the exact build it measured.
export async function hashStandalone(file){
  const path=resolve(file??await freshStandalone())
  const sha256=createHash('sha256').update(await readFile(path)).digest('hex')
  return {path,sha256}
}

// `base` is a served game (a dev or preview server from qa/servers.mjs, e.g.
// http://127.0.0.1:5173 or .../zp/); without it the standalone file is used.
export function gameUrl({file,base,query='qa&reference',hash}={}){
  const url=base?new URL(base):pathToFileURL(resolve(file??standalone))
  if(base&&!url.pathname.startsWith('/zp/')&&!url.pathname.endsWith('.html'))url.pathname='/zp/'
  url.search=query
  if(hash)url.hash=hash
  return url.href
}

// Collects uncaught page errors into the returned array; with console:true
// also console errors. log:true echoes console errors and warnings to stderr.
// maxLength cuts each collected message, so one huge error cannot flood a report.
export function watchErrors(page,{console:consoleErrors=false,log=false,maxLength=Infinity}={}){
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message.slice(0,maxLength));if(log)console.error(e.stack)})
  page.on('console',m=>{
    const type=m.type()
    if(log&&(type==='error'||type==='warning'))console.error(m.text().slice(0,Math.min(maxLength,2000)))
    if(consoleErrors&&type==='error')errors.push(m.text().slice(0,maxLength))
  })
  return errors
}

// CDP cannot reliably fulfil a 97 MB response as one base64 message.
// Stream just the requested HTML on a private port for the page's lifetime.
const servers=new WeakMap()
async function localDocument(page,file){
  let entry=servers.get(page)
  if(!entry){
    entry={file}
    const server=createServer((req,res)=>{
      if(req.url.split('?')[0]!=='/zp/Zaporizhzhia.html'){
        res.writeHead(404).end()
        return
      }
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.setHeader('Cache-Control','no-store')
      const stream=createReadStream(entry.file)
      res.on('close',()=>stream.destroy())
      stream.on('error',()=>res.destroy()).pipe(res)
    })
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    server.unref()
    page.once('close',()=>server.close())
    entry.base='http://127.0.0.1:'+server.address().port+'/zp/Zaporizhzhia.html'
    servers.set(page,entry)
  }
  entry.file=file
  return entry.base
}

// The game streams 1.2 ms of the city per drawn frame: 72 ms a second at 60 fps, but
// about 1 ms at the one frame a second of a runner, so the queue took minutes to empty.
// Between slow frames, run the slices that the missed frames would have run.
function pace(){
  const step=1000/60
  let last=performance.now()
  setInterval(()=>{
    const now=performance.now(),missed=Math.min(120,Math.floor((now-last)/step)-1)
    last=now
    const sim=window.sim
    if(!sim||sim.stats.frames<3||sim.replay?.hold)return
    for(let i=0;i<missed&&sim.district.queue.length;i++)sim.district.load()
  },step)
}
const paced=new WeakSet()

// A slow check on a runner looks the same as a stuck one. Every 15 s the page logs how
// many frames it drew, how long they took and what the city still waits for.
function trace(){
  let slow=0,worst=0,last=performance.now(),drawn=0
  setInterval(()=>{const now=performance.now(),d=now-last;last=now;if(d>100)slow+=d;worst=Math.max(worst,d)},50)
  setInterval(()=>{
    const sim=window.sim
    console.info('QA trace '+JSON.stringify(sim?{at:Math.round(performance.now()/1000),frames:sim.stats.frames-drawn,
      blocked:Math.round(slow),worst:Math.round(worst),queued:sim.district?.queue.length,building:!!sim.district?.pending,
      glazing:!!sim.glazing?.busy,bounce:!!sim.bounce?.busy,hold:sim.replay?.hold,paused:sim.ui?.paused,
      x:Math.round(sim.player?.x),z:Math.round(sim.player?.z)}:{at:Math.round(performance.now()/1000),blocked:Math.round(slow),worst:Math.round(worst)}))
    slow=worst=0;drawn=sim?.stats.frames??0
  },15_000)
}
const traced=new WeakSet()

// Loads the streets and collision data around a point, as the game does on the way there.
// One slow frame on a runner can outlast the 15 s download limit. The game drops a
// failed file after 2 s and asks again, so a check has to do the same.
function streaming(){
  window.streamTo=async(x,z)=>{
    for(let left=4;;left--){
      try{return await window.sim.district.prefetch(x,z)}catch(error){
        if(!left)throw error
        await new Promise(r=>setTimeout(r,2500))
      }
    }
  }
}
const streams=new WeakSet()

// Limits of 10 s and more in the scripts allow for a slow machine, and were measured on a
// graphics card. Raise them here, or every script needs its own number for a runner.
// Shorter ones often check that something happens promptly, so they stay.
const patientPages=new WeakSet()
function bePatient(page){
  if(!software||patientPages.has(page))return
  patientPages.add(page)
  const raise=ms=>ms>=10_000?atLeast(ms):ms
  const options=o=>o?.timeout===undefined?o:{...o,timeout:raise(o.timeout)}
  const {setDefaultTimeout,waitForFunction,waitForSelector,locator}=page
  page.setDefaultTimeout=ms=>setDefaultTimeout.call(page,raise(ms))
  page.waitForFunction=(f,arg,o)=>waitForFunction.call(page,f,arg,options(o))
  page.waitForSelector=(s,o)=>waitForSelector.call(page,s,options(o))
  page.locator=(...args)=>{
    const found=locator.apply(page,args),{waitFor}=found
    found.waitFor=o=>waitFor.call(found,options(o))
    return found
  }
}

// Without a graphics card almost all of a frame is fragment shading: 14 s of it against
// 1 s without, at 1120x680. This skips it from the first frame, so the start is quick too.
// Pictures would be blank, so none are saved.
const unshaded=new WeakSet()
async function skipShading(page){
  if(unshaded.has(page))return
  unshaded.add(page)
  await page.addInitScript(()=>{
    const {getContext}=HTMLCanvasElement.prototype
    HTMLCanvasElement.prototype.getContext=function(kind,...rest){
      const gl=getContext.call(this,kind,...rest)
      if(gl&&kind==='webgl2')gl.enable(gl.RASTERIZER_DISCARD)
      return gl
    }
  })
  page.screenshot=async({path}={})=>{
    if(!path)throw Error('This check reads a picture, so it cannot use noRaster')
    console.log('No graphics card, picture skipped:',path)
  }
}

// Navigates an existing page to the game and waits for its first frames.
// Pass `file` to test a prepared copy (for example a control build); it is
// then never rebuilt. Without `timeout` the start wait uses the page's
// default timeout. frames:false returns right after navigation, for checks
// of a failed or partial start. idle:true also waits for the first district
// pages to stream in, as settle() does. noRaster:true enables gl.RASTERIZER_DISCARD
// after initialization so non-visual Chrome checks skip SwiftShader fragment shading.
// noRaster:'runner' does so only without a graphics card, and saves no pictures there: for
// checks that take pictures for people but never judge them.
// Use it to reload one page several times. paced:false leaves streaming to drawn
// frames alone on a runner too, for checks that count its slices. The page also gets
// window.streamTo(x,z): await it before reading roads or collisions away from the player.
export async function loadGame(page,{file,base,query,hash,init,frames=2,idle=false,drain=false,noRaster=false,paced:keepPace=true,timeout,waitUntil}={}){
  timeout=atLeast(timeout)
  if(software&&keepPace&&!paced.has(page)){paced.add(page);await page.addInitScript(pace)}
  bePatient(page)
  if(noRaster&&software)await skipShading(page)
  if(!streams.has(page)){streams.add(page);await page.addInitScript(streaming)}
  if(process.env.CI&&!traced.has(page)){
    traced.add(page);await page.addInitScript(trace)
    page.on('console',m=>{if(m.text().startsWith('QA trace'))console.log(m.text())})
  }
  // When qa/run.mjs serves fresh unpacked dist/ over local HTTP, use it unless
  // the script explicitly requested a standalone HTML file or custom base URL.
  if(!base&&!file&&process.env.ZP_QA_DIST_URL)base=process.env.ZP_QA_DIST_URL
  const target=base?undefined:file??await freshStandalone()
  // init: a function, {script,arg} for addInitScript(script,arg), or an array of either.
  for(const item of [init].flat())if(item)await(typeof item==='function'?page.addInitScript(item):page.addInitScript(item.script,item.arg))
  const url=gameUrl({file:target,base,query,hash}),options=waitUntil?{waitUntil}:undefined
  const loopback=async()=>page.goto(gameUrl({base:await localDocument(page,resolve(target)),query,hash}),options)
  if(target&&process.env.ZP_QA_LOOPBACK==='1')await loopback()
  else try{await page.goto(url,options)}catch(e){
    // A managed Chrome, such as the one in ChatGPT's cloud computer, forbids file:// pages.
    if(!target||!/ERR_BLOCKED/.test(e.message))throw e
    await loopback()
  }
  if(frames===false)return page
  await page.waitForFunction(frames=>window.sim?.stats.frames>frames||/Could not start/.test(document.body.innerText),frames,timeout===undefined?undefined:{timeout})
  if(!await page.evaluate(()=>!!window.sim))throw Error('Game did not start: '+(await page.evaluate(()=>document.body.innerText)).slice(0,500))
  if(noRaster===true)await page.evaluate(()=>{const gl=sim.renderer.getContext();gl.enable(gl.RASTERIZER_DISCARD)})
  if(idle)await settle(page,{frames:0,glazing:false,drain,timeout:timeout??patience})
  return page
}

// A visitor without ?qa or inspect chooses a place, weather and a car before the city
// loads. Accepts what the lobby offers. Open the page with frames:false first:
// the game draws nothing until the place is chosen.
export async function passLobby(page){
  await page.locator('#lobby .open .go').click()
  await page.locator('#lobby .skyFoot .go').click()
  await page.locator('#lobby>.go').click()
}

// Opens a new page on the game. `setup(page)` runs before navigation, for
// routes, CDP sessions or handlers that must see the first request. Remaining
// options go to browser.newPage (viewport, hasTouch, deviceScaleFactor...).
// Pass init only on the first load of a page: each loadGame adds it again.
export async function openGame(browser,{file,base,query,hash,init,frames,idle,drain,noRaster=false,paced,timeout,waitUntil,setup,console:consoleErrors,log,maxLength,...context}={}){
  // No default viewport: Playwright's own 1280x720 keeps ported scripts on the frame they always had.
  const page=await browser.newPage(context)
  // The start wait uses the page default, so a longer setDefaultTimeout in setup applies to it.
  page.setDefaultTimeout(patience)
  const errors=watchErrors(page,{console:consoleErrors,log,maxLength})
  bePatient(page)
  if(setup)await setup(page)
  // Offline contexts cannot navigate to the local dist server. Keep file:// coverage.
  const target=file??(context.offline&&!base?await freshStandalone():undefined)
  await loadGame(page,{file:target,base,query,hash,init,frames,idle,drain,noRaster,paced,timeout,waitUntil})
  return {page,errors}
}

// Waits until streaming is idle: `frames` more frames drawn, no district pages
// queued and, unless glazing:false, no window reflections being re-probed.
// Two extra animation frames let the last uploaded page reach the screen.
// drain:true loads every queued page at once instead of one per frame, which
// takes a second each without a graphics card. Not for checks of streaming itself.
export async function settle(page,{frames=5,glazing=true,drain=false,timeout=patience}={}){
  if(drain)await page.evaluate(()=>sim.district.load(Infinity))
  const start=await page.evaluate(()=>sim.stats.frames)
  await page.waitForFunction(({start,frames,glazing})=>
    sim.stats.frames>start+frames&&!sim.district.queue.length&&!(glazing&&sim.glazing.busy)&&!sim.bounce?.busy,
  {start,frames,glazing},{timeout:atLeast(timeout)}).catch(async error=>{
    // Name what was still busy. Without it every slow or stuck check reads the same.
    const state=await page.evaluate(start=>({drawn:sim.stats.frames-start,queued:sim.district.queue.length,
      building:!!sim.district.pending,glazing:!!sim.glazing.busy,bounce:!!sim.bounce?.busy}),start).catch(()=>undefined)
    if(state)error.stack+='\nStill settling: '+JSON.stringify(state)
    throw error
  })
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
}

// Jumps to a place by id, a {p,target,...} place object or a bare {x,z,yaw,pitch,fov}
// pose such as an entry of qa/cameras.json, then settles. A second pose turns the camera only:
// coordinates there would be ignored and the shot would show the place instead, so they throw.
export function jumpTarget(place,pose){
  if(pose&&('x' in pose||'z' in pose))throw Error('Coordinates belong in the first argument: jump {"x":..,"z":..,"yaw":..,"pitch":..}')
  if(typeof place==='string'||place?.p)return {place,pose}
  // Player requests give a compass heading in degrees; cameras and sim.player use yaw in radians.
  const {x,z,heading=0,yaw=heading*Math.PI/180,pitch=0,fov=62}=place??{}
  if(![x,z,yaw,pitch,fov].every(Number.isFinite))throw Error('Jump needs a place id or numeric x and z')
  return {place:{p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},pose:{yaw,pitch,fov,...pose}}
}
export async function jumpTo(page,place,pose,settleOptions){
  await page.evaluate(({place,pose})=>{
    const target=typeof place==='string'?sim.city.places.find(p=>p.id===place):place
    if(!target)throw Error('Unknown place '+place+'. Known: '+sim.city.places.map(p=>p.id).join(', '))
    sim.jump(target.name?target:{...sim.city.places[0],id:'probe',...target},pose)
  },jumpTarget(place,pose))
  await settle(page,settleOptions)
}

// Saves a screenshot when `dir` is set; scripts pass their optional output folder straight through.
export async function shot(page,dir,name){
  if(!dir)return
  await mkdir(dir,{recursive:true})
  const path=join(dir,name.endsWith('.png')?name:name+'.png')
  // Software WebGL frames at 1280x720 can exceed Playwright's 30 s screenshot cap on Linux CI.
  await page.screenshot({path,timeout:process.platform==='linux'?180_000:30_000})
  return path
}
