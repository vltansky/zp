import * as T from 'three'
import {device} from './deviceProfile.ts'
import {PatientTextures} from './patientTextures.ts'

const loader=new PatientTextures()
const cache=new Map<string,T.Texture>()
const placeholders=new WeakSet<T.Texture>()
const pending=new WeakMap<T.Texture,(()=>void)[]>()

// In standalone HTML builds, imported image URLs are multi-MB base64 data URIs.
// Hash long URLs into a short fixed key so the cache Map never pins MBs of
// concatenated base64 strings in V8 JS heap.
function cacheKey(url:string,srgb:boolean){
  if(url.length<=256)return (srgb?'1:':'0:')+url
  let h1=0x811c9dc5,h2=0x01000193
  for(let i=0;i<url.length;i++){
    const c=url.charCodeAt(i)
    h1=Math.imul(h1^c,0x01000193)
    h2=Math.imul(h2^c,0x85ebca6b)
  }
  return (srgb?'1:':'0:')+url.length+':'+(h1>>>0).toString(36)+':'+(h2>>>0).toString(36)
}

export function sharedTexture(url:string,srgb=true,placeholder?:string,limit=Infinity){
  const key=cacheKey(url,srgb)
  let map=cache.get(key)
  if(!map){
    map=loader.load(url,loaded=>{
      const image=loaded.image as HTMLImageElement
      if(image.width>limit){
        const small=document.createElement('canvas')
        small.width=limit;small.height=Math.round(image.height*limit/image.width)
        small.getContext('2d')!.drawImage(image,0,0,small.width,small.height)
        ;(loaded as T.Texture<TexImageSource>).image=small
      }
      // WebGL storage cannot grow from the placeholder to the final scan.
      // Drop only its GPU allocation so all shared materials retain the map.
      if(placeholders.has(loaded)){
        placeholders.delete(loaded)
        loaded.dispose()
      }
      const waiting=pending.get(loaded)
      if(waiting){
        pending.delete(loaded)
        for(const notify of waiting)notify()
      }
    })
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=Math.min(8,device.anisotropy)
    if(srgb)map.colorSpace=T.SRGBColorSpace
    cache.set(key,map)
  }
  if(placeholder&&!map.image){
    placeholders.add(map)
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle=placeholder
    ctx.fillRect(0,0,1,1)
    map.image=canvas
    map.needsUpdate=true
  }
  return map
}

// Clones share the base Source and WebGLTexture handle when cache-key fields
// match, while keeping per-caller .repeat/.offset transforms isolated.
export function clonedTexture(url:string,srgb=true){
  const base=sharedTexture(url,srgb)
  const copy=base.clone()
  if(!base.image||placeholders.has(base)){
    if(!base.image)copy.version=0
    let list=pending.get(base)
    if(!list){list=[];pending.set(base,list)}
    list.push(()=>{copy.needsUpdate=true})
  }
  return copy
}
