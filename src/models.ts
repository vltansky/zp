import {cachedFetch,dropCached} from './streamCache.ts'
import {fitSize,originalModel} from './mobileModelUrl.ts'
export {fitSize} from './mobileModelUrl.ts'
import {gunzip} from './gunzip.ts'
import {again} from './retry.ts'
import * as T from 'three'
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js'
import type {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {device} from './deviceProfile.ts'

// The GLB textures decode to 138 MB, 184 MB with mipmaps on the GPU.
// On a phone, replace each image larger than the budget with a scaled copy
// before the first upload and release the decoded original.
function fitTextures(root:T.Object3D,max:number){
  if(!(max<Infinity))return
  const seen=new Set<object>()
  root.traverse(o=>{
    const material=(o as T.Mesh).material
    if(!material)return
    for(const m of Array.isArray(material)?material:[material])for(const value of Object.values(m)){
      if(!(value instanceof T.Texture)||seen.has(value.source))continue
      seen.add(value.source)
      const image=value.image as {width?:number;height?:number}|null
      const {width=0,height=0}=image??{}
      const size=fitSize(width,height,max)
      if(!size)continue
      const canvas=document.createElement('canvas')
      ;[canvas.width,canvas.height]=size
      canvas.getContext('2d')!.drawImage(image as CanvasImageSource,0,0,...size)
      if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap)image.close()
      value.source.data=canvas
      value.source.needsUpdate=true
    }
  })
}

export async function loadModel(url:string):Promise<GLTF>{
  if(waiting?.url===url){
    const {model}=waiting
    waiting=undefined
    return model
  }
  const loader=new GLTFLoader()
  // Vite emits packed models. Development and the self-contained HTML
  // still hand GLTFLoader the original URL or an embedded data URI.
  const gltf=url.endsWith('.bin')?await unpack(loader,url).catch(error=>{
    const original=originalModel(url)
    if(!original)throw error
    console.warn('Retrying original model',error)
    return unpack(new GLTFLoader(),original)
  }):await loader.loadAsync(url)
  fitTextures(gltf.scene,device.modelTexture)
  return gltf
}

// Only packed models carry Draco geometry, so the self-contained page never asks for the decoder.
// Terminate idle Draco WASM workers after decoding finishes so they do not pin ~15-20 MB of heap.
let decoder:Promise<DRACOLoader>|undefined,inFlight=0,idleTimer:ReturnType<typeof setTimeout>|undefined
function draco(){
  if(idleTimer!==undefined){clearTimeout(idleTimer);idleTimer=undefined}
  // Every packed model waits for this one file, so a single refused request must not end the start.
  return decoder??=again(async()=>{
    const {DRACOLoader,DRACO_GLTF_CONFIG}=await import('three/addons/loaders/DRACOLoader.js')
    const loader=new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG).setWorkerLimit(device.mobile?1:4).preload()
    // The loader remembers a failed download for good. Learn of it here and start afresh next time.
    await (loader as unknown as {decoderPending:Promise<void>}).decoderPending
    return loader
  }).catch(error=>{
    decoder=undefined
    throw error
  })
}
function releaseDraco(){
  if(inFlight>0||!decoder)return
  if(idleTimer!==undefined)clearTimeout(idleTimer)
  idleTimer=setTimeout(()=>{
    idleTimer=undefined
    if(inFlight>0||!decoder)return
    const current=decoder
    decoder=undefined
    void current.then(loader=>loader.dispose(),()=>{})
  },1500)
}

async function unpack(loader:GLTFLoader,url:string){
  inFlight++
  try{
    const [response,decode]=await Promise.all([cachedFetch(url),draco()])
    loader.setDRACOLoader(decode)
    if(!response.ok||!response.body)throw Error('Model '+url+' HTTP '+response.status)
    try{
      return await loader.parseAsync(await (await gunzip(response.body)).arrayBuffer(),'')
    }catch(error){
      await dropCached(url)
      throw error
    }
  }finally{
    inFlight--
    releaseDraco()
  }
}

// The opening scene modifies materials and disposes its own GPU resources.
// Hand the pristine Tavria to the garage once, sharing only decoded pixels.
let waiting:{url:string;model:GLTF}|undefined
export async function loadOpeningCar(url:string){
  const model=await loadModel(url)
  if(!device.mobile)return model
  const scene=model.scene.clone()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    o.geometry=o.geometry.clone()
    o.material=o.material.clone()
    if(o.material.map)o.material.map=o.material.map.clone()
  })
  waiting={url,model}
  return {scene}
}
