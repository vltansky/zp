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
