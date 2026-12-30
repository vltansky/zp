import {writeScan} from './scanPixels.ts'
import * as T from 'three'
import ScanWorker from './scanWorker.ts?worker&inline'
import type {ScanJob,ScanLayers} from './scanWorker.ts'
import cliff from '../assets/rock_face.webp'
import fracture from '../assets/rock_face_n.webp'
import sand from '../assets/sand_01.webp'
import ripples from '../assets/sand_01_n.webp'
import tar from '../assets/worn_asphalt.webp'
import cracks from '../assets/cracked_concrete.webp'
import mortar from '../assets/cracked_concrete_n.webp'
import grain from '../assets/worn_asphalt_n.webp'
import earth from '../assets/park_dirt.webp'
import leaves from '../assets/leafy_grass.webp'
import {device} from './deviceProfile.ts'
import {patientFetch,patientImage} from './retry.ts'

// A null source lets the browser drop the pixels once the GPU holds them.
function sampling<X extends T.DataArrayTexture|T.CompressedArrayTexture>(map:X,release:()=>void){
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=Math.min(4,device.anisotropy)
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.onUpdate=()=>{release();map.onUpdate=null}
  return map
}

// Decode away from the main thread. Safari before 16.4 has no 2D context in a
// worker, and a file opened from disk may refuse one: both reject here.
async function decodeInWorker(paths:string[],size:number,channels:2|4,compact:boolean):Promise<ScanLayers>{
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')throw Error('No worker canvas')
  const scans=await Promise.all(paths.map(async path=>{
    const response=await patientFetch(()=>fetch(path,typeof AbortSignal!=='undefined'&&'timeout' in AbortSignal?{signal:AbortSignal.timeout(15000)}:undefined))
    if(!response.ok)throw Error('Scan HTTP '+response.status)
    return response.blob()
  }))
  const worker=new ScanWorker()
  try{
    return await new Promise((resolve,reject)=>{
      // A stalled worker must not hold the first frame forever.
      const timer=setTimeout(()=>reject(Error('Scan worker timeout')),compact?15000:6000)
      worker.onerror=e=>{e.preventDefault();clearTimeout(timer);reject(Error(e.message))}
      worker.onmessageerror=()=>{clearTimeout(timer);reject(Error('Scan worker message error'))}
      worker.onmessage=({data}:{data:ScanLayers|{error:string}})=>{
        clearTimeout(timer)
        if('error' in data)reject(Error(data.error))
        else resolve(data)
      }
      worker.postMessage({scans,size,channels,compact} satisfies ScanJob)
    })
  }finally{worker.terminate()}
}

async function decodeHere(paths:string[],size:number,channels:2|4):Promise<ScanLayers>{
  const pixels=new Uint8Array(size*size*channels*paths.length)
  await Promise.all(paths.map(async(src,i)=>{
    const image=await patientImage(src)
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const ctx=canvas.getContext('2d')!
    ctx.translate(0,size);ctx.scale(1,-1)
    ctx.drawImage(image,0,0,size,size)
    writeScan(pixels,i,ctx.getImageData(0,0,size,size).data,channels)
    canvas.width=canvas.height=0
  }))
  return {compressed:false,levels:[pixels]}
}

// WebGL2 guarantees 16 fragment texture units. Pack the local scans by size and
// colour space, so the same outer-city textures can be used across tile seams.
// The result is a shared uniform: its texture is only chosen after decoding.
function stack(paths:string[],size:number,color:boolean){
  const layers={value:sampling(new T.DataArrayTexture(null,size,size,paths.length),()=>{}) as T.DataArrayTexture|T.CompressedArrayTexture,
    ready:Promise.resolve()}
  const channels=color?4:2
  layers.ready=decodeInWorker(paths,size,channels,color&&!device.mobile).catch(error=>{
    console.warn('Decoding scans on the main thread',error)
    return decodeHere(paths,size,channels)
  }).then(({compressed,levels})=>{
    if(compressed){
      const mipmaps=levels.map((data,i)=>({data,width:size>>i,height:size>>i}))
      const map=new T.CompressedArrayTexture(mipmaps,size,size,paths.length,T.RGBA_BPTC_Format)
      layers.value=sampling(map,()=>{map.mipmaps=[]})
    }else{
      const map=new T.DataArrayTexture(levels[0],size,size,paths.length)
      if(!color)map.format=T.RGFormat
      map.generateMipmaps=true
      layers.value=sampling(map,()=>{map.image.data=null})
    }
    if(color)layers.value.colorSpace=T.SRGBColorSpace
    layers.value.needsUpdate=true
  })
  return layers
}
// Six 1024 layers take 34 MB with mipmaps, or 8 MB as BC7 on a desktop.
// Relief loses more to compression and is a twelfth of the raw size, so it stays raw.
export const localColor=stack([tar,cracks,earth,leaves,sand,cliff],device.groundTexture,true)
export const localNormal=stack([grain,mortar,ripples,fracture],Math.min(device.groundTexture,512),false)
