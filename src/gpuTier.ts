import type * as T from 'three'

// Classify WebGL renderer strings into startup quality tiers using live
// production FPS data: Intel integrated GPUs (~18 FPS on Win/Mac), ARM Mali
// non-Immortalis (~19 avg / 11 med FPS), PowerVR (~15 avg / 7 med FPS) and
// low-end Adreno 3xx-63x start on direct-to-screen low quality instead of
// getting trapped in 2-shadow + RGBA16F HDR mode.
export type GpuTier='software'|'light'|'standard'

const softwareRe=/SwiftShader|llvmpipe|softpipe|software rasterizer|Microsoft Basic Render/i
const intelIntegratedRe=/\bintel\b/i
const intelArcRe=/\barc\b/i
// Integrated AMD laptop/APU GPUs ("Radeon(TM) Graphics", "Radeon Vega", "Radeon R5",
// "Radeon 610M/620M/740M") struggle at ~20 FPS / 46 ms GPU in HDR+shadows, while
// faster RDNA2/3 APUs (680M/760M/780M/880M/890M) and discrete cards stay standard.
const amdIntegratedRe=/\bradeon(?:\(tm\))?\s*(?:graphics\b|vega(?:\s*(?:[3-9]|1[01]|mobile))?\b|r[2-7]\b|(?:6[12]0|740)m\b)/i
const amdDiscreteRe=/\b(?:rx\b|pro\b|firepro|vii\b|r[89]\b|hd\s*[6789]\d\d\d|vega\s*(?:56|64)|instinct)/i
const maliRe=/\bmali\b|mali-/i
const immortalisRe=/immortalis/i
const powerVrRe=/powervr|imagination/i
const lowAdrenoRe=/adreno(?:\s*\(tm\))?\s*(?:[345]\d\d|6[0123]\d)\b/i

export function classifyGpu(rendererName:string,mobile:boolean):GpuTier{
  if(!rendererName)return 'standard'
  if(softwareRe.test(rendererName))return 'software'
  if(!mobile){
    if(intelIntegratedRe.test(rendererName)&&!intelArcRe.test(rendererName))return 'light'
    if(amdIntegratedRe.test(rendererName)&&!amdDiscreteRe.test(rendererName))return 'light'
    return 'standard'
  }
  if(powerVrRe.test(rendererName))return 'light'
  if(maliRe.test(rendererName)&&!immortalisRe.test(rendererName))return 'light'
  if(lowAdrenoRe.test(rendererName))return 'light'
  return 'standard'
}

export interface GpuTierTargets {
  sky:{quality:number;reduce(value:boolean):void;set(reduceOnly?:boolean):void}
  budget:{startReduced():void;startLight():void}
  scene:{environment:T.Texture|null}
  district?:{nearLimit:number}
}

export function applyGpuTier(rendererName:string,mobile:boolean,allowLight:boolean,allowSoftware:boolean,
  {sky,budget,scene,district}:GpuTierTargets):GpuTier{
  const tier=classifyGpu(rendererName,mobile)
  if(tier==='software'&&allowSoftware){
    budget.startReduced()
    sky.quality=0
    sky.reduce(true)
    scene.environment=null
  }else if(tier==='light'&&allowLight){
    sky.quality=0
    sky.set()
    budget.startLight()
    if(district)district.nearLimit=mobile?95:115
  }
  return tier
}
