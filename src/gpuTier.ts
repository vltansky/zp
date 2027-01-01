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
const maliRe=/\bmali\b|mali-/i
const immortalisRe=/immortalis/i
const powerVrRe=/powervr|imagination/i
const lowAdrenoRe=/adreno(?:\s*\(tm\))?\s*(?:[345]\d\d|6[0123]\d)\b/i

export function classifyGpu(rendererName:string,mobile:boolean):GpuTier{
  if(!rendererName)return 'standard'
  if(softwareRe.test(rendererName))return 'software'
  if(!mobile)return intelIntegratedRe.test(rendererName)&&!intelArcRe.test(rendererName)?'light':'standard'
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
