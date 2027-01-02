import {pixelRatio,type DeviceBudget} from './deviceProfile.ts'
import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'

type ResolutionMode='auto'|'0.75'|'1'|'1.25'|'max'
type QualityIndex=0|1|2

export interface GraphicsPrefs {
  preset:QualityIndex|null
  resolution:ResolutionMode
  adaptive:boolean
}

const presetKey='zp-graphics-preset'
const resolutionKey='zp-graphics-resolution'
const adaptiveKey='zp-graphics-auto'
const validModes=new Set<ResolutionMode>(['auto','0.75','1','1.25','max'])

function readKey(storage:Pick<Storage,'getItem'>|undefined,key:string){
  try{return storage?.getItem(key)??null}catch{return null}
}
function writeKey(storage:Pick<Storage,'setItem'|'removeItem'>|undefined,key:string,value:string|null){
  try{
    if(value===null)storage?.removeItem(key)
    else storage?.setItem(key,value)
  }catch{/* Storage may be blocked. */}
}

// Ignore saved graphics preferences under ?qa or explicit ?graphics= overrides so
// automated captures, guards and benchmarks remain deterministic.
export function loadGraphicsPrefs(search=typeof location==='undefined'?'':location.search,
  storage:Pick<Storage,'getItem'>|undefined=typeof localStorage==='undefined'?undefined:localStorage):GraphicsPrefs{
  const params=new URLSearchParams(search)
  if(params.has('qa')||params.has('graphics'))return {preset:null,resolution:'auto',adaptive:true}
  const rawPreset=readKey(storage,presetKey)
  const preset=rawPreset==='0'||rawPreset==='1'||rawPreset==='2'?Number(rawPreset) as QualityIndex:null
  const rawRes=readKey(storage,resolutionKey) as ResolutionMode|null
  const resolution=rawRes&&validModes.has(rawRes)?rawRes:'auto'
  const adaptive=readKey(storage,adaptiveKey)!=='0'
  return {preset,resolution,adaptive}
}

export function saveGraphicsPrefs(prefs:GraphicsPrefs,search=typeof location==='undefined'?'':location.search,
  storage:Pick<Storage,'setItem'|'removeItem'>|undefined=typeof localStorage==='undefined'?undefined:localStorage){
  const params=new URLSearchParams(search)
  if(params.has('qa')||params.has('graphics'))return
  writeKey(storage,presetKey,prefs.preset===null?null:String(prefs.preset))
  writeKey(storage,resolutionKey,prefs.resolution==='auto'?null:prefs.resolution)
  writeKey(storage,adaptiveKey,prefs.adaptive?null:'0')
}

export const graphicsPrefs=loadGraphicsPrefs()

// Compute drawing-buffer pixel ratio respecting manual resolution selection while
// preserving the device's VRAM pixel ceiling so manual Max cannot crash mobile tabs.
export function resolvePixelRatio(prefs:GraphicsPrefs,budget:DeviceBudget,dpr:number,quality:number,
  width:number,height:number,budgetScale:number,native:boolean){
  if(prefs.resolution==='auto'){
    const scale=quality===1||budget.mobile&&quality===2?budgetScale:Math.min(1,budgetScale)
    return pixelRatio(budget,dpr,quality,width,height,scale,native)
  }
  const ceiling=Math.min(dpr,Math.sqrt(budget.pixels/Math.max(1,width*height)))
  if(prefs.resolution==='max'){
    const cap=Math.max(budget.ratios[quality],budget.sharpRatio)
    return Math.min(ceiling,cap)
  }
  const factor=Number(prefs.resolution)
  if(factor>1)return Math.min(ceiling,Math.max(budget.ratios[quality],budget.sharpRatio),budget.ratios[quality]*factor)
  return Math.min(ceiling,budget.ratios[quality])*factor
}

export function graphicsSettingsMarkup(){
  return `<label>${tr('Якість і тіні')}<select id="quality"><option>${tr('Низька')}</option><option selected>${tr('Середня')}</option><option>${tr('Висока')}</option></select></label>`+
    `<label>${tr('Чіткість')}<select id="resolution"><option value="auto">${tr('Автоматично')}</option><option value="0.75">75%</option><option value="1">100%</option><option value="1.25">125%</option><option value="max">${tr('Макс.')}</option></select></label>`+
    `<label>${tr('Автопідлаштування FPS')}<input type="checkbox" id="autoGraphics" checked></label>`
}

export function wireGraphicsSettings(
  el:<E extends HTMLElement=HTMLElement>(id:string)=>E,
  sky:{quality:number;reduce(value:boolean):void},
  lighting:()=>void,
  onManualResize:()=>void,
  prefs:GraphicsPrefs=graphicsPrefs
){
  const quality=el<HTMLSelectElement>('quality')
  const resolution=el<HTMLSelectElement>('resolution')
  const auto=el<HTMLInputElement>('autoGraphics')
  quality.selectedIndex=sky.quality??1
  resolution.value=prefs.resolution
  auto.checked=prefs.adaptive
  quality.oninput=lighting
  quality.addEventListener('change',e=>{
    if(!e.isTrusted)return
    prefs.preset=quality.selectedIndex as QualityIndex
    saveGraphicsPrefs(prefs)
    telemetry?.used('quality',['low','medium','high'][prefs.preset])
  })
  resolution.onchange=e=>{
    prefs.resolution=resolution.value as ResolutionMode
    if(e.isTrusted){
      saveGraphicsPrefs(prefs)
      telemetry?.used('resolution',prefs.resolution)
    }
    onManualResize()
  }
  auto.onchange=e=>{
    prefs.adaptive=auto.checked
    if(!prefs.adaptive)sky.reduce(false)
    if(e.isTrusted){
      saveGraphicsPrefs(prefs)
      telemetry?.used('auto-graphics',prefs.adaptive?'on':'off')
    }
    onManualResize()
  }
}
