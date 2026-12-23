import * as T from 'three'
import {device} from './deviceProfile.ts'
import satellite from '../assets/satellite.jpg'
import {applyCover} from './groundCover.ts'

export const aerial=new T.DataTexture()

export async function preloadAerial(){
  const image=new Image()
  image.src=satellite
  await image.decode()
  return image
}

// The embedded grid and the existing Sentinel color composite cover the same
// rectangle. Upload them together to stay within the WebGL2 sampler limit.
export async function prepareAerial(cover:string|Uint8Array,ready?:Promise<HTMLImageElement>){
  const image=await (ready??preloadAerial())
  const {width,height}=image
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')!
  ctx.translate(0,height);ctx.scale(1,-1)
  ctx.drawImage(image,0,0)
  const {data}=ctx.getImageData(0,0,width,height)
  applyCover(data,width,height,typeof cover==='string'?atob(cover):cover)
  aerial.image={data:new Uint8Array(data.buffer),width,height}
  aerial.colorSpace=T.SRGBColorSpace
  aerial.generateMipmaps=true
  aerial.minFilter=T.LinearMipmapLinearFilter
  aerial.magFilter=T.LinearFilter
  aerial.anisotropy=Math.min(4,device.anisotropy)
  aerial.needsUpdate=true
}

// Raster registration follows the Sentinel capture, independent of world bounds.
export const aerialSampling=`
vec2 aerialUV(vec2 p){
  vec2 uv=(p-vec2(-4114.,-3336.))/vec2(11445.,10563.);
  return vec2(uv.x,1.-uv.y);
}
float aerialWeight(vec2 uv){
  vec2 outside=max(-uv,uv-1.)*vec2(11445.,10563.);
  return 1.-smoothstep(0.,55.,max(outside.x,outside.y));
}
`
