import assert from 'node:assert/strict'
import {mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {gzip as gzipCb} from 'node:zlib'
import test from 'node:test'
import sharp from 'sharp'
import {compactModel,mobileModel} from '../mobileModels.mjs'
import {deviceBudget} from '../src/deviceProfile.ts'
import {fitSize} from '../src/models.ts'
import {modelUrl} from '../src/mobileModelUrl.ts'

const gzip=promisify(gzipCb)
const mimeFormat:Record<string,string>={'image/jpeg':'jpeg','image/png':'png','image/webp':'webp'}

function inspect(bytes:Buffer){
  assert.equal(bytes.toString('ascii',0,4),'glTF')
  assert.equal(bytes.readUInt32LE(4),2)
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const jsonLength=bytes.readUInt32LE(12)
  assert.equal(bytes.toString('ascii',16,20),'JSON')
  const end=20+jsonLength
  const {buffers,bufferViews,images,...scene}=JSON.parse(bytes.toString('utf8',20,end))
  assert.equal(bytes.readUInt32LE(end),buffers[0].byteLength)
  assert.equal(bytes.toString('ascii',end+4,end+8),'BIN\0')
  const parts=bufferViews.map(({byteOffset=0,byteLength}:any)=>bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength))
  return {scene,parts,images}
}

test('mobile variants are strictly smaller per model, preserve non-image bytes, and decode cleanly',async()=>{
  const limit=deviceBudget(true).modelTexture
  const files=readdirSync('assets').filter(name=>name.endsWith('.glb'))
  let fullBytes=0,phoneBytes=0,fullPixels=0,phonePixels=0,cursor=0
  // Bounded concurrency avoids libvips/gzip thread thrash while cutting wall time ~4x.
  await Promise.all(Array.from({length:Math.min(4,files.length)},async()=>{
    while(cursor<files.length){
      const file=files[cursor++]
      const path='assets/'+file,bytes=readFileSync(path),original=inspect(bytes)
      const packed=await mobileModel(path)
      if(!original.images){assert.equal(packed,null);continue}
      assert.ok(packed,file)
      const [originalGz,mobileGz]=await Promise.all([gzip(bytes),gzip(packed)])
      assert.ok(packed.length<bytes.length,`${file} raw mobile (${packed.length}) should be < desktop (${bytes.length})`)
      assert.ok(mobileGz.length<originalGz.length,`${file} gzipped mobile (${mobileGz.length}) should be < desktop (${originalGz.length})`)
      fullBytes+=originalGz.length
      phoneBytes+=mobileGz.length
      const mobile=inspect(packed)
      assert.deepEqual(mobile.scene,original.scene)
      const allowWebp=Array.isArray(original.scene.extensionsUsed)&&original.scene.extensionsUsed.includes('EXT_texture_webp')
      const imageByView=new Map<number,any>(mobile.images.map((image:any)=>[image.bufferView,image]))
      await Promise.all(original.parts.map(async(data:Buffer,index:number)=>{
        const image=imageByView.get(index)
        if(!image){assert.deepEqual(mobile.parts[index],data);return}
        const [{width,height},result]=await Promise.all([sharp(data).metadata(),sharp(mobile.parts[index]).metadata()])
        fullPixels+=width*height
        phonePixels+=result.width*result.height
        assert.deepEqual([result.width,result.height],fitSize(width,height,limit)??[width,height])
        assert.equal(result.format,mimeFormat[image.mimeType],`${file} image ${index} mimeType ${image.mimeType} must match decoded format ${result.format}`)
        assert.ok(image.mimeType==='image/jpeg'||image.mimeType==='image/png'||(allowWebp&&image.mimeType==='image/webp'),
          `${file} image ${index} uses unsupported mimeType ${image.mimeType}`)
      }))
    }
  }))
  assert.ok(phoneBytes<fullBytes)
  assert.ok(phonePixels<fullPixels/4)
})

test('mobileModel returns null if re-encoding would not shrink the GLB',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-mobile-glb-'))
  try{
    // A 512x512 solid-color lossless WebP is ~44 B; re-encoding as lossy WebP at 256x256 is larger.
    const webp=await sharp({create:{width:512,height:512,channels:3,background:{r:0,g:0,b:0}}}).webp({lossless:true}).toBuffer()
    const align=(n:number)=>Math.ceil(n/4)*4
    const binLen=align(webp.length)
    const gltf={
      asset:{version:'2.0'},
      extensionsUsed:['EXT_texture_webp'],
      buffers:[{byteLength:binLen}],
      bufferViews:[{buffer:0,byteOffset:0,byteLength:webp.length}],
      images:[{bufferView:0,mimeType:'image/webp'}],
    }
    const json=Buffer.from(JSON.stringify(gltf))
    const jsonLen=align(json.length)
    const glb=Buffer.alloc(20+jsonLen+8+binLen)
    glb.write('glTF',0,'ascii')
    glb.writeUInt32LE(2,4)
    glb.writeUInt32LE(glb.length,8)
    glb.writeUInt32LE(jsonLen,12)
    glb.write('JSON',16,'ascii')
    json.copy(glb,20)
    glb.fill(32,20+json.length,20+jsonLen)
    glb.writeUInt32LE(binLen,20+jsonLen)
    glb.write('BIN\0',24+jsonLen,'ascii')
    webp.copy(glb,28+jsonLen)
    const file=join(dir,'tiny.glb')
    writeFileSync(file,glb)
    assert.equal(await mobileModel(file),null)
  }finally{
    rmSync(dir,{recursive:true,force:true})
  }
})

test('desktop keeps original model, phone uses packed variant',()=>{
  assert.equal(modelUrl('full.bin','phone.bin',deviceBudget(false)),'full.bin')
  assert.equal(modelUrl('full.bin','phone.bin',deviceBudget(true)),'phone.bin')
  assert.equal(modelUrl('full.bin','phone.bin',deviceBudget(true,true)),'phone.bin')
})

test('compact models keep every vertex within a hair, every index and every pixel',async()=>{
  const files=readdirSync('assets').filter(name=>name.endsWith('.glb'))
  const width:Record<string,number>={VEC2:2,VEC3:3,VEC4:4}
  await Promise.all(files.map(async file=>{
    const bytes=readFileSync('assets/'+file),before=inspect(bytes),after=inspect(await compactModel(bytes)),views=before.scene.accessors
    assert.equal(after.scene.accessors.length,views.length,file)
    const rounded=new Map<number,string>()
    for(const mesh of before.scene.meshes)for(const p of mesh.primitives)for(const [name,i] of Object.entries(p.attributes))if(views[i as number].componentType===5126)rounded.set(i as number,name)
    const pictures=new Set((before.images??[]).map((image:any)=>image.bufferView)),touched=new Set([...rounded.keys()].map(i=>views[i].bufferView))
    for(const [i,part] of before.parts.entries())if(!pictures.has(i)&&!touched.has(i))assert.ok(part.equals(after.parts[i]),`${file} view ${i}`)
    for(const [i,name] of rounded){
      const a=views[i],n=width[a.type],stride=(JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12))).bufferViews[a.bufferView].byteStride??n*4)
      const limit=name==='POSITION'?Math.max(...a.max.map((v:number,k:number)=>v-a.min[k]))/65536:2**-10
      for(let v=0;v<a.count;v++)for(let k=0;k<n;k++){
        const at=(a.byteOffset??0)+v*stride+k*4
        const gap=Math.abs(before.parts[a.bufferView].readFloatLE(at)-after.parts[a.bufferView].readFloatLE(at))
        if(gap>limit)assert.fail(`${file} ${name} moved by ${gap}`)
      }
    }
    await Promise.all((before.images??[]).map(async(image:any,i:number)=>{
      const [a,b]=await Promise.all([before.parts[image.bufferView],after.parts[after.images[i].bufferView]].map(x=>sharp(x).ensureAlpha().raw().toBuffer()))
      assert.ok(a.equals(b),`${file} picture ${i}`)
    }))
  }))
})
