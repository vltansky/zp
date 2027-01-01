import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {deviceBudget} from './src/deviceProfile.ts'
import {fitSize} from './src/mobileModelUrl.ts'

const align=n=>Math.ceil(n/4)*4

export function writeModel(bytes,gltf,parts){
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

// Finest steps nobody can see: a 65536th of the part, .06 degrees, an eighth
// of a pixel in a 2048 map. The exporters' noise below them does not compress.
const steps={NORMAL:2**-10,TANGENT:2**-10,COLOR:2**-10,TEXCOORD:2**-14,WEIGHTS:2**-12}
const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}

// Same vertices, order and types, so the game reads the model as before.
// PNG pictures become lossless WebP with the same pixels.
export async function compactModel(source){
  const bytes=Buffer.from(source),end=20+bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,end))
  if(gltf.buffers.length!==1||gltf.buffers[0].uri||bytes.toString('ascii',end+4,end+8)!=='BIN\0')return bytes
  const done=new Set()
  for(const mesh of gltf.meshes??[])for(const {attributes} of mesh.primitives)for(const [name,index] of Object.entries(attributes)){
    const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView]
    if(a.componentType!==5126||!view||a.sparse||done.has(index))continue
    const n=width[a.type],extent=name==='POSITION'?Math.max(...a.max.map((v,i)=>v-a.min[i])):0
    const step=extent?2**Math.floor(Math.log2(extent/65536)):steps[name.split('_')[0]]
    if(!step)continue
    done.add(index)
    const from=end+8+(view.byteOffset??0)+(a.byteOffset??0),stride=view.byteStride??n*4
    const low=Array(n).fill(Infinity),high=Array(n).fill(-Infinity)
    for(let v=0;v<a.count;v++)for(let i=0;i<n;i++){
      const at=from+v*stride+i*4,value=Math.round(bytes.readFloatLE(at)/step)*step+0
      bytes.writeFloatLE(value,at)
      low[i]=Math.min(low[i],value);high[i]=Math.max(high[i],value)
    }
    if(a.min)a.min=low
    if(a.max)a.max=high
  }
  const parts=gltf.bufferViews.map(({byteOffset=0,byteLength})=>bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength))
  const converted=new Set()
  await Promise.all((gltf.images??[]).map(async(image,index)=>{
    if(image.mimeType!=='image/png'||image.bufferView===undefined)return
    const webp=await sharp(parts[image.bufferView]).webp({lossless:true,exact:true,effort:6}).toBuffer()
    if(webp.length>=parts[image.bufferView].length)return
    parts[image.bufferView]=webp
    image.mimeType='image/webp'
    converted.add(index)
  }))
  for(const texture of gltf.textures??[])if(converted.has(texture.source)){
    texture.extensions={...texture.extensions,EXT_texture_webp:{source:texture.source}}
    delete texture.source
  }
  if(converted.size)for(const key of ['extensionsUsed','extensionsRequired'])gltf[key]=[...new Set([...gltf[key]??[],'EXT_texture_webp'])]
  return writeModel(bytes,gltf,parts)
}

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
  const out=writeModel(bytes,gltf,parts)
  return out.length<bytes.length?out:null
}
