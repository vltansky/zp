import type * as T from 'three'
import {device} from './deviceProfile.ts'

// A canvas keeps its pixels after the GPU copy, so a texture drawn once
// costs its size twice. iOS Safari also caps the canvas memory of a page
// and returns no context past it. On handheld devices, empty the canvas
// after the first upload. Only for canvases never redrawn or read back.
export function uploadOnce<X extends T.Texture>(texture:X,mobile=device.mobile):X{
  if(mobile)texture.onUpdate=()=>{
    const image=texture.image as {width:number;height:number}
    image.width=image.height=0
    texture.onUpdate=null
  }
  return texture
}

// Track shared TextureLoader maps so they can be uploaded to the GPU before
// entering the frustum mid-drive, avoiding 15-34 ms lazy decode/mipmap stalls.
const pendingTextures=new Set<T.Texture>()
export function trackTexture<X extends T.Texture>(texture:X):X{
  pendingTextures.add(texture)
  return texture
}

export function warmTextures(renderer:T.WebGLRenderer,limitMs:number){
  if(!pendingTextures.size)return
  const stop=limitMs===Infinity?Infinity:performance.now()+limitMs
  for(const t of pendingTextures){
    const img=t.image as {complete?:boolean;naturalWidth?:number;width?:number;height?:number}|undefined
    if(!img)continue
    // Skip unloaded images and 1x1 placeholder canvases until the real asset arrives.
    if('complete' in img){
      if(!img.complete||!img.naturalWidth)continue
    }else if(!img.width||!img.height||(img.width===1&&img.height===1))continue
    pendingTextures.delete(t)
    renderer.initTexture(t)
    if(performance.now()>=stop)return
  }
}
