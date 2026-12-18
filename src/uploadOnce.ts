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
