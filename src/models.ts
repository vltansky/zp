import * as T from 'three'
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js'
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

// The scaled size, or undefined when the image already fits.
export function fitSize(width:number,height:number,max:number):[number,number]|undefined{
  if(!(width>0&&height>0)||Math.max(width,height)<=max)return
  const k=max/Math.max(width,height)
  return [Math.max(1,Math.round(width*k)),Math.max(1,Math.round(height*k))]
}

export async function loadModel(url:string):Promise<GLTF>{
  const loader=new GLTFLoader()
  // Vite emits packed models. Development and the self-contained HTML
  // still hand GLTFLoader the original URL or an embedded data URI.
  const gltf=url.endsWith('.bin')?await unpack(loader,url):await loader.loadAsync(url)
  fitTextures(gltf.scene,device.modelTexture)
  return gltf
}

async function unpack(loader:GLTFLoader,url:string){
  const response=await fetch(url)
  if(!response.ok||!response.body)throw Error('Model '+url+' HTTP '+response.status)
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  return loader.parseAsync(await new Response(stream).arrayBuffer(),'')
}
