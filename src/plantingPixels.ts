import {plantingMask} from './lawnField.ts'

// A canvas belongs to one streamed page. Its compact coverage survives
// clearing the uploaded image and expires with the page's texture.
const masks=new WeakMap<HTMLCanvasElement|OffscreenCanvas,Uint8Array>()
export function rememberPlanting(canvas:HTMLCanvasElement,pixels:Uint8Array){
  masks.set(canvas,pixels)
}

export function plantingPixels(canvas:HTMLCanvasElement|OffscreenCanvas){
  const cached=masks.get(canvas)
  if(cached)return cached
  const context=canvas.getContext('2d') as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D
  const raw=context.getImageData(0,0,canvas.width,canvas.height)
  const pixels=plantingMask(raw.data,canvas.width)
  masks.set(canvas,pixels)
  return pixels
}

// Worker side of a page's ground image. Coverage is read here at native size,
// before any resize for a phone: the main thread would stall on the readback
// the first time grass reaches the page.
export function uploadSize(canvas:OffscreenCanvas,lod:number,limit:number){
  if(lod>0)return {image:canvas}
  const planting=plantingPixels(canvas)
  if(limit>=canvas.width)return {image:canvas,planting}
  // Reproduce Three's drawImage resize without sending a 1040 px canvas to the UI.
  const image=new OffscreenCanvas(limit,limit)
  image.getContext('2d')!.drawImage(canvas,0,0,limit,limit)
  canvas.width=canvas.height=0
  return {image,planting}
}
