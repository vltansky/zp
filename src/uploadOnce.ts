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

// Vertex arrays stay in memory after the GPU copy as well. Near buildings are
// drawn once uploaded and never edited, so a phone keeps only the GPU copy.
// The empty array keeps its type and the attribute keeps its count. Culling
// may read the bounds later, so compute them first. Do not use this where a
// later step reads the vertices or uploads the geometry again.
export function dropVertices(geometry:T.BufferGeometry,mobile=device.mobile){
  if(!mobile)return
  const attributes:(T.BufferAttribute|T.InterleavedBufferAttribute|null)[]=[...Object.values(geometry.attributes),geometry.index]
  for(const attribute of attributes){
    if(!attribute||'isInterleavedBufferAttribute' in attribute)continue
    attribute.onUpload(()=>{attribute.array=attribute.array.slice(0,0)})
  }
}
