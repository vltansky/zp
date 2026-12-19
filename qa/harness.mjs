// Shared Chrome harness for scripts that drive the standalone game in ?qa mode.
// Usage:
//   import {withBrowser,openGame,settle,shot} from './harness.mjs'
//   await withBrowser(async browser=>{
//     const {page,errors}=await openGame(browser,{hash:'sobornyi-mac-drive',viewport:{width:980,height:680}})
//     await settle(page)
//     ...asserts against window.sim...
//     assert.deepEqual(errors,[])
//   })
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {mkdir,readdir,stat} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
export const standalone=join(root,'dist/Zaporizhzhia.html')

// SwiftShader keeps WebGL 2 available headless. Without the two throttling
// flags a backgrounded page stops advancing frames and every settle() times out.
export const chromeArgs=['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']

export function launch({args=[],...options}={}){
  return chromium.launch({channel:'chrome',headless:true,...options,args:[...chromeArgs,...args]})
}

// Closes the browser even when an assertion throws, so a failed check never leaves Chrome running.
export async function withBrowser(fn,options){
  const browser=await launch(options)
  try{return await fn(browser)}finally{await browser.close()}
}

// Inputs of build.mjs. A file under these newer than the standalone means the
// check would run against stale code, which passes or fails for the wrong reason.
const inputs=['src','assets','data','index.html','build.mjs','cityPayload.mjs','browserTarget.mjs']
async function newest(path){
  const info=await stat(path).catch(()=>undefined)
  if(!info)return 0
  if(!info.isDirectory())return info.mtimeMs
  const entries=await readdir(path,{withFileTypes:true})
  let latest=info.mtimeMs
  for(const e of entries)if(!e.name.startsWith('.'))latest=Math.max(latest,await newest(join(path,e.name)))
  return latest
}

// Rebuilds dist/Zaporizhzhia.html (about a second) when any input changed since
// the last build. Set ZP_NO_REBUILD=1 to test exactly the file on disk.
export async function freshStandalone(){
  if(process.env.ZP_NO_REBUILD==='1')return standalone
  const built=(await stat(standalone).catch(()=>undefined))?.mtimeMs??0
  let latest=0
  for(const input of inputs)latest=Math.max(latest,await newest(join(root,input)))
  if(latest>built){
    console.error('qa/harness: standalone is older than sources, rebuilding')
    execFileSync(process.execPath,['build.mjs'],{cwd:root,stdio:['ignore','ignore','inherit']})
  }
  return standalone
}

export function gameUrl({file,query='qa&reference',hash}={}){
  const url=pathToFileURL(resolve(file??standalone))
  url.search=query
  if(hash)url.hash=hash
  return url.href
}

// Opens the game and waits for its first frames. Pass `file` to test a
// prepared copy (for example a control build); it is then never rebuilt.
// `errors` collects uncaught page errors, plus console errors with consoleErrors:true.
export async function openGame(browser,{file,query,hash,viewport={width:1280,height:800},init,consoleErrors=false,frames=2,timeout=60_000,...context}={}){
  const target=file??await freshStandalone()
  const page=await browser.newPage({viewport,...context})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(consoleErrors)page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  if(init)await page.addInitScript(init)
  await page.goto(gameUrl({file:target,query,hash}))
  await page.waitForFunction(frames=>window.sim?.stats.frames>frames||/Could not start/.test(document.body.innerText),frames,{timeout})
  if(!await page.evaluate(()=>!!window.sim))throw Error('Game did not start: '+(await page.evaluate(()=>document.body.innerText)).slice(0,500))
  return {page,errors}
}

// Waits until streaming is idle: `frames` more frames drawn, no district pages
// queued and, unless glazing:false, no window reflections being re-probed.
// Two extra animation frames let the last uploaded page reach the screen.
export async function settle(page,{frames=5,glazing=true,timeout=60_000}={}){
  const start=await page.evaluate(()=>sim.stats.frames)
  await page.waitForFunction(({start,frames,glazing})=>
    sim.stats.frames>start+frames&&!sim.district.queue.length&&!(glazing&&sim.glazing.busy),
  {start,frames,glazing},{timeout})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))))
}

// Jumps to a place by id (or a {p,target,...} place object), with an optional pose, then settles.
export async function jumpTo(page,place,pose,settleOptions){
  await page.evaluate(([place,pose])=>{
    const target=typeof place==='string'?sim.city.places.find(p=>p.id===place):place
    if(!target)throw Error('Unknown place '+place)
    sim.jump(target,pose)
  },[place,pose])
  await settle(page,settleOptions)
}

// Saves a screenshot when `dir` is set; scripts pass their optional output folder straight through.
export async function shot(page,dir,name){
  if(!dir)return
  await mkdir(dir,{recursive:true})
  const path=join(dir,name.endsWith('.png')?name:name+'.png')
  await page.screenshot({path,timeout:30_000})
  return path
}
