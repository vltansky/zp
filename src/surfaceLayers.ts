import * as T from 'three'
import tar from '../assets/worn_asphalt.webp'
import cracks from '../assets/cracked_concrete.webp'
import mortar from '../assets/cracked_concrete_n.webp'
import grain from '../assets/worn_asphalt_n.webp'
import earth from '../assets/park_dirt.webp'
import leaves from '../assets/leafy_grass.webp'

// WebGL2 guarantees 16 fragment texture units. Pack the local scans by size and
// colour space, so the same outer-city textures can be used across tile seams.
function stack(paths:string[],size:number,srgb:boolean){
  const stride=size*size*4,pixels=new Uint8Array(stride*paths.length)
  const map=new T.DataArrayTexture(pixels,size,size,paths.length)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  if(srgb)map.colorSpace=T.SRGBColorSpace
  const ready=Promise.all(paths.map(async(src,i)=>{
    const image=new Image()
    image.src=src
    await image.decode()
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const ctx=canvas.getContext('2d')!
    ctx.translate(0,size);ctx.scale(1,-1)
    ctx.drawImage(image,0,0,size,size)
    pixels.set(ctx.getImageData(0,0,size,size).data,i*stride)
  })).then(()=>{map.needsUpdate=true})
  return {map,ready}
}
export const localColor=stack([tar,cracks,earth,leaves],1024,true)
export const localNormal=stack([grain,mortar],512,false)
