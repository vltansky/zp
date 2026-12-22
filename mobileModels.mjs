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
  for(const image of gltf.images){
    const index=image.bufferView
    if(index===undefined)continue
    const input=sharp(parts[index])
    const {width,height}=await input.metadata()
    const size=fitSize(width,height,limit)
    if(!size)continue
    const resized=input.resize(...size)
    // Keep EXT_texture_webp where already declared. Core glTF accepts PNG.
    const webp=image.mimeType==='image/webp'
    parts[index]=await (webp?resized.webp({lossless:true}):resized.png()).toBuffer()
    image.mimeType=webp?'image/webp':'image/png'
    changed=true
  }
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
  return out
}
