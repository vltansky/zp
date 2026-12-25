// Run a slice of src/ without the full game: in Chrome (UI panels, controls)
// or in Node (geometry, collision). Sources resolve from the repo root, so
// write imports as './src/<module>.ts'.
//
//   const {page,errors}=await mount(browser,`
//     import {Controls} from './src/control.ts'
//     window.controls=new Controls(...)
//   `,{viewport:{width:844,height:390},hasTouch:true,query:'qa&touch=1'})
//
//   const {World}=await importSource(`export {World} from './src/geography.ts'`)
import {build} from 'esbuild'
import {readFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inlineWorker} from '../inlineWorker.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const pixel='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
// Imported scenery decodes images and audio at module load even with no
// WebGL scene. A 1x1 GIF keeps those loads succeeding and the bundle small.
const stubAssets=models=>({name:'stub-assets',setup(b){
  if(models)b.onLoad({filter:/\.glb$/},async({path})=>({contents:await readFile(path),loader:'dataurl'}))
  b.onLoad({filter:/\.(jpg|png|webp|mp3|glb)$/},()=>({contents:pixel,loader:'text'}))
  b.onLoad({filter:/\.hdr$/},()=>({contents:'',loader:'text'}))
}})

// Bundles `source` for the browser. `globalName` exposes its exports, as with format:'iife'.
// `models` keeps the real GLB files instead of the stub.
// Cached per source, so a script that mounts several pages bundles once.
const bundles=new Map()
export function bundle(source,{globalName,name='qa-mount',models=false}={}){
  const key=JSON.stringify([source,globalName,models])
  if(!bundles.has(key))bundles.set(key,bundleOnce(source,globalName,name,models))
  return bundles.get(key)
}
async function bundleOnce(source,globalName,name,models){
  const result=await build({stdin:{contents:source,resolveDir:root,sourcefile:name+'.ts',loader:'ts'},
    plugins:[inlineWorker,stubAssets(models)],bundle:true,write:false,format:'iife',globalName})
  return result.outputFiles[0].text
}

const shell='<canvas id="game"></canvas><div id="ui"></div>'

// Serves the game's DOM shell and src/game.css at the game's own URL, then runs
// the bundled `source`. Every request gets the shell unless `route(request)`
// returns a Playwright fulfill object for it, so nothing reaches the network.
// The page's location matches the real game, so ?qa, &touch=1 and other
// query flags behave as in play.
export async function mount(browser,source,{query='qa',viewport={width:1280,height:800},route,init,css=true,html=shell,models=false,...context}={}){
  const script=await bundle(source,{models})
  const page=await browser.newPage({viewport,...context})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',async r=>{
    const answer=route&&await route(r.request())
    await r.fulfill(answer??{contentType:'text/html',body:html})
  })
  for(const fn of [init].flat())if(fn)await page.addInitScript(fn)
  await page.goto('http://localhost/zp/?'+query)
  if(css)await page.addStyleTag({content:await readFile(resolve(root,'src/game.css'),'utf8')})
  await page.addScriptTag({content:script})
  return {page,errors}
}

// Bundles `source` for Node and imports it. Modules share one copy of
// everything they import, unlike separate dynamic imports, so World's
// WeakMap indexes are the same ones the builders read.
export async function importSource(source,{name='qa-import'}={}){
  const result=await build({stdin:{contents:source,resolveDir:root,sourcefile:name+'.ts',loader:'ts'},
    plugins:[inlineWorker],bundle:true,write:false,format:'esm',platform:'node',footer:{js:`//# sourceURL=${name}.bundle.mjs`},
    loader:{'.png':'empty','.webp':'empty','.jpg':'empty','.mp3':'empty','.glb':'empty','.hdr':'empty'}})
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
}
