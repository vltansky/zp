import * as T from 'three'
import satellite from '../assets/satellite.jpg'
import {applyCover} from './groundCover.ts'

export const aerial=new T.DataTexture()

// The embedded grid and the existing Sentinel color composite cover the same
// rectangle. Upload them together to stay within the WebGL2 sampler limit.
export async function prepareAerial(cover:string){
  const image=new Image()
  image.src=satellite
  await image.decode()
  const {width,height}=image
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')!
  ctx.translate(0,height);ctx.scale(1,-1)
  ctx.drawImage(image,0,0)
  const {data}=ctx.getImageData(0,0,width,height)
  applyCover(data,width,height,atob(cover))
  aerial.image={data:new Uint8Array(data.buffer),width,height}
  aerial.colorSpace=T.SRGBColorSpace
  aerial.generateMipmaps=true
  aerial.minFilter=T.LinearMipmapLinearFilter
  aerial.magFilter=T.LinearFilter
  aerial.anisotropy=4
  aerial.needsUpdate=true
}
