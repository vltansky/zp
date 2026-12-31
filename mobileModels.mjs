import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {deviceBudget} from './src/deviceProfile.ts'
import {fitSize} from './src/mobileModelUrl.ts'

const align=n=>Math.ceil(n/4)*4

// These exports are single-buffer GLB 2.0 files. Keep view indices stable so
// animation, skin and geometry accessors continue to point at the same bytes.
export async function mobileModel(id){
  const bytes=readFileSync(id)
  const end=20+bytes.readUInt32LE(12)
  const gltf=JSON.parse(bytes.toString('utf8',20,end))
  if(!gltf.images?.length)return null
  if(gltf.buffers.length!==1||gltf.buffers[0].uri||bytes.toString('ascii',end+4,end+8)!=='BIN\0')return null
  const limit=deviceBudget(true).modelTexture
  const parts=gltf.bufferViews.map(({byteOffset=0,byteLength})=>bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength))
  let changed=false
  await Promise.all(gltf.images.map(async image=>{
    const index=image.bufferView
    if(index===undefined)return
    const raw=parts[index]
    const {width,height,hasAlpha}=await sharp(raw).metadata()
    const size=fitSize(width,height,limit)
    if(!size)return
    const transparent=hasAlpha&&((await sharp(raw).stats()).channels.at(-1)?.min??255)<255
    const resized=sharp(raw).resize(...size)
    // Keep EXT_texture_webp where already declared. Core glTF 2.0 supports JPEG
    // and PNG natively without extensions; use JPEG for opaque textures and
    // palette-quantized PNG for textures with actual transparency.
    if(image.mimeType==='image/webp'){
      parts[index]=await resized.webp({quality:85,alphaQuality:95,smartSubsample:true}).toBuffer()
      image.mimeType='image/webp'
    }else if(transparent){
      parts[index]=await resized.png({compressionLevel:9,palette:true,quality:85}).toBuffer()
      image.mimeType='image/png'
    }else{
      parts[index]=await resized.jpeg({quality:85,mozjpeg:true}).toBuffer()
      image.mimeType='image/jpeg'
    }
    changed=true
  }))
  if(!changed)return null
  let length=0
  for(const [index,part] of parts.entries()){
    Object.assign(gltf.bufferViews[index],{byteOffset:length,byteLength:part.length})
    length+=align(part.length)
  }
  gltf.buffers[0].byteLength=length
  const json=Buffer.from(JSON.stringify(gltf)),bin=20+align(json.length)
  // GLB requires space-padded JSON and zero-padded binary on 4-byte boundaries.
  const out=Buffer.alloc(bin+8+length)
  bytes.copy(out,0,0,20)
  out.writeUInt32LE(out.length,8)
  out.writeUInt32LE(bin-20,12)
  json.copy(out,20)
  out.fill(32,20+json.length,bin)
  out.writeUInt32LE(length,bin)
  out.write('BIN\0',bin+4)
  parts.forEach((part,i)=>part.copy(out,bin+8+gltf.bufferViews[i].byteOffset))
  return out.length<bytes.length?out:null
}
