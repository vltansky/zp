import {plantingMask} from './lawnField.ts'

// A canvas belongs to one streamed page. Its compact coverage survives
// clearing the uploaded image and expires with the page's texture.
const masks=new WeakMap<HTMLCanvasElement|OffscreenCanvas,Uint8Array>()
export function rememberPlanting(canvas:HTMLCanvasElement,pixels:Uint8Array){
  masks.set(canvas,pixels)
}

export function plantingPixels(canvas:HTMLCanvasElement|OffscreenCanvas,cover?:Uint8Array){
  const cached=masks.get(canvas)
  if(cached)return cached
  const context=canvas.getContext('2d') as CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D
  const raw=context.getImageData(0,0,canvas.width,canvas.height)
  // Keep turf and paving in two nibbles per half metre for ground interactions.
  if(cover){
    const d=raw.data,w=canvas.width
    for(let z=2,k=0;z<w;z+=4)for(let x=2;x<w;x+=4){
      const i=(z*w+x)*4,r=d[i],g=d[i+1],b=d[i+2],paint=Math.min(r,g,b)
      cover[k++]=Math.min(r,b)-g>127?0:((r-paint)&240)|(Math.min(255,g+b-paint)>>4)
    }
  }
  const pixels=plantingMask(raw.data,canvas.width)
  masks.set(canvas,pixels)
  return pixels
}

// Worker side of a page's ground image. Coverage is read here at native size,
// before any resize for a phone: the main thread would stall on the readback
// the first time grass reaches the page.
export function uploadSize(canvas:OffscreenCanvas,lod:number,limit:number){
  if(lod>0)return {image:canvas}
  const cover=new Uint8Array(canvas.width**2/16),planting=plantingPixels(canvas,cover)
  if(limit>=canvas.width)return {image:canvas,planting,cover}
  // Reproduce Three's drawImage resize without sending a 1040 px canvas to the UI.
  const image=new OffscreenCanvas(limit,limit)
  image.getContext('2d')!.drawImage(canvas,0,0,limit,limit)
  canvas.width=canvas.height=0
  return {image,planting,cover}
}
