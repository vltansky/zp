import {killedOften,takeKill,type Kill} from './pageKill.ts'
// Phones and tablets share one memory pool between the page and the GPU.
// iOS Safari reloads a tab that outgrows it ("A problem repeatedly
// occurred"), so touch devices get a smaller budget for decoded textures,
// shadow depth and the drawing buffer. Desktop keeps the original limits.
export type DeviceBudget={
  mobile:boolean
  // Four samples per pixel for views drawn straight to the screen. The other
  // presets smooth the scene in the optics target. See smoothScreen.ts.
  antialias:boolean
  // Drawing-buffer pixels before the preset and frame-budget scales.
  pixels:number
  // Drawing-buffer pixels per CSS pixel on the low, medium and high presets.
  // A 3x phone stretches a ratio near one over three screen rows.
  ratios:[number,number,number]
  // The medium preset may grow to this ratio while frames stay short. At 1.13
  // a 2x screen shows a third of its pixels, stretched: the city looked out of
  // focus. On an M-series Mac at 1280x720 the full 2x adds 3 to 4 ms a frame.
  // FrameBudget reaches it in two steps and never after a lost context.
  sharpRatio:number
  // Upload limit for every image texture. Three downsamples larger ones.
  textureSize:number
  // Decoded GLB images. Vehicles and people rarely cover 512 screen pixels.
  modelTexture:number
  // Layer size of the packed ground scans.
  groundTexture:number
  // The sun and its static cache share this size. Below 4096 a desktop
  // drops the far cascade; a phone keeps a 1024 one.
  shadowMapSize:number
  // Radius of full-detail pages. Each holds a 1040 px ground mask, 4.3 MB
  // in its canvas and 5.8 MB with mipmaps on the GPU, plus its architecture.
  nearPages:number
  // Maximum anisotropic filtering taps on ground, aerial and facade textures.
  anisotropy:number
  // People on foot within 118 m. Beyond 32 m each one is a single light
  // figure (src/crowdFar.ts), so most of them cost little.
  pedestrians:number
  // Moving cars on the middle of Sobornyi. Other streets hold 48 at most.
  cars:number
}

const desktop:DeviceBudget={mobile:false,antialias:true,pixels:4300000,ratios:[.78,1.13,1.65],sharpRatio:2,textureSize:Infinity,modelTexture:1024,groundTexture:1024,shadowMapSize:Infinity,nearPages:Infinity,anisotropy:8,pedestrians:60,cars:76}
const handheld:DeviceBudget={mobile:true,antialias:false,pixels:1200000,ratios:[1,1.35,1.7],sharpRatio:1.9,textureSize:512,modelTexture:256,groundTexture:256,shadowMapSize:1024,nearPages:130,anisotropy:2,pedestrians:28,cars:48}

// Keep retry settings on the current URL. A reload must pick them up before
// the first model and the material arrays decode, even without web storage.
const recovery:DeviceBudget={...handheld,pixels:480000,ratios:[.78,1.13,1.65],sharpRatio:1.13,textureSize:256,modelTexture:128,groundTexture:128,anisotropy:1}

// ?mobile=1 and ?mobile=0 override detection. iPadOS reports a Mac
// user agent, so a Mac with touch points is a tablet. A touch laptop with
// a mouse keeps the desktop budget.
export function mobileDevice(search:string,agent:string,points:number,coarse:boolean,hover:boolean){
  const forced=new URLSearchParams(search).get('mobile')
  if(forced==='1'||forced==='0')return forced==='1'
  return /iPhone|iPad|iPod|Android|Mobile/i.test(agent)||/Macintosh/.test(agent)&&points>1||coarse&&!hover
}

// iPhones and iPads. An iPad calls itself a Mac.
export function appleTouch(agent:string,points:number){
  return /iPhone|iPad|iPod/.test(agent)||/Macintosh/.test(agent)&&points>1
}

export function deviceBudget(mobile:boolean,retry=false,memoryGB?:number):DeviceBudget{
  // The preview already treats 2 GB as constrained. Select before decoding
  // models and lighting, since lowering the frame scale cannot release them.
  if(!mobile)return desktop
  return retry||memoryGB!==undefined&&memoryGB<=2?recovery:handheld
}

export function pixelRatio(budget:DeviceBudget,dpr:number,quality:number,width:number,height:number,scale=1,native=false){
  // Allow 1440 × 900 at 2× only for a settled high-quality desktop view.
  if(native&&!budget.mobile&&quality===2&&scale===1)return Math.min(dpr,2,Math.sqrt(5184000/(width*height)))
  const most=Math.min(dpr,Math.sqrt(budget.pixels/(width*height)))
  // Extra sharpness stays within the screen and the memory for its pixels.
  // High starts closer to the sharp ceiling than medium and ends at the same one.
  return scale>1?Math.min(most,Math.max(budget.ratios[quality],budget.sharpRatio),budget.ratios[quality]*scale):Math.min(most,budget.ratios[quality])*scale
}

// A browser refresh bypasses the in-game recovery link. Protect one load
// in this tab, expiring the hint before an unrelated visit inherits it.
const retryKey='zp-graphics-retry'
export function rememberGraphicsLoss(tab:Pick<Storage,'setItem'>,now=Date.now()){
  tab.setItem(retryKey,String(now))
}
export function takeGraphicsRetry(tab:Pick<Storage,'getItem'|'removeItem'>,now=Date.now()){
  const saved=tab.getItem(retryKey)
  if(!saved)return false
  tab.removeItem(retryKey)
  const age=now-Number(saved)
  return age>=0&&age<600000
}
// A replacement tab loses sessionStorage. Use the existing loss timestamp
// only during the same short recovery window, not the week-long Retina cap.
export const graphicsLossKey='zp-graphics-failed'
export function recentGraphicsLoss(storage:Pick<Storage,'getItem'>,now=Date.now()){
  const saved=storage.getItem(graphicsLossKey)
  const age=now-Number(saved)
  return saved!==null&&age>=0&&age<600000
}
// Only phones leave a mark, so a computer finds nothing here. Checks with ?qa
// neither leave one nor take it.
function lastKill():Kill|undefined{
  if(new URLSearchParams(location.search).has('qa'))return
  try{return takeKill(localStorage,sessionStorage)}catch{/* Storage can be blocked. */}
}
function retryGraphics(){
  if(killed?.sure)return true
  try{if(!new URLSearchParams(location.search).has('qa')&&killedOften(localStorage))return true}catch{/* Storage can be blocked. */}
  try{if(takeGraphicsRetry(sessionStorage))return true}catch{/* The explicit link works without storage. */}
  try{if(recentGraphicsLoss(localStorage))return true}catch{/* Storage can be blocked. */}
  return new URLSearchParams(location.search).get('graphics')==='low'
}

// The lobby's car is drawn in a worker, which cannot measure the screen. Its name says what it runs on.
export const carWorker='zp-car',phoneCarWorker='zp-car-phone'
const browser=typeof window!=='undefined'&&typeof matchMedia==='function'
// The phone closed the previous page while the player was looking at it.
export const killed=browser?lastKill():undefined
export const device=typeof window==='undefined'&&(globalThis as {name?:string}).name===phoneCarWorker?handheld:deviceBudget(browser&&mobileDevice(location.search,navigator.userAgent,navigator.maxTouchPoints,
  matchMedia('(pointer:coarse)').matches,matchMedia('(hover:hover)').matches),browser&&retryGraphics(),
  browser?(navigator as Navigator&{deviceMemory?:number}).deviceMemory:undefined)
export const recovering=device===recovery

// Software rasterizers spend seconds on a shadowed HDR frame.
export function softwareGraphics(gl:WebGLRenderingContext|WebGL2RenderingContext){
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  return !!info&&/SwiftShader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
}
