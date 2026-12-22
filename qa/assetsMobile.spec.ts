import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import test from 'node:test'
import sharp from 'sharp'
import {mobileModel} from '../mobileModels.mjs'
import {deviceBudget} from '../src/deviceProfile.ts'
import {fitSize} from '../src/models.ts'
import {modelUrl} from '../src/mobileModelUrl.ts'

function inspect(bytes:Buffer){
  assert.equal(bytes.readUInt32LE(8),bytes.length)
  const end=20+bytes.readUInt32LE(12)
  const {buffers,bufferViews,images,...scene}=JSON.parse(bytes.toString('utf8',20,end))
  assert.equal(bytes.readUInt32LE(end),buffers[0].byteLength)
  const parts=bufferViews.map(({byteOffset=0,byteLength}:any)=>bytes.subarray(end+8+byteOffset,end+8+byteOffset+byteLength))
  return {scene,parts,images}
}

test('mobile variants preserve every non-image byte, scene graph and phone texture size',async()=>{
  const limit=deviceBudget(true).modelTexture
  let fullBytes=0,phoneBytes=0,fullPixels=0,phonePixels=0
  for(const file of readdirSync('assets').filter(name=>name.endsWith('.glb'))){
    const path='assets/'+file,bytes=readFileSync(path),original=inspect(bytes)
    const packed=await mobileModel(path)
    if(!original.images){assert.equal(packed,null);continue}
    assert.ok(packed,file)
    fullBytes+=gzipSync(bytes).length
    phoneBytes+=gzipSync(packed).length
    const mobile=inspect(packed)
    assert.deepEqual(mobile.scene,original.scene)
    const views=new Set(original.images.map((image:any)=>image.bufferView))
    for(const [index,data] of original.parts.entries()){
      if(!views.has(index)){assert.deepEqual(mobile.parts[index],data);continue}
      const {width,height}=await sharp(data).metadata()
      const result=await sharp(mobile.parts[index]).metadata()
      fullPixels+=width*height
      phonePixels+=result.width*result.height
      assert.deepEqual([result.width,result.height],fitSize(width,height,limit)??[width,height])
    }
  }
  assert.ok(phoneBytes<fullBytes)
  assert.ok(phonePixels<fullPixels/4)
})

test('desktop keeps original model, phone uses packed variant',()=>{
  assert.equal(modelUrl('full.bin','phone.bin',deviceBudget(false)),'full.bin')
  assert.equal(modelUrl('full.bin','phone.bin',deviceBudget(true)),'phone.bin')
  assert.equal(modelUrl('full.bin','phone.bin',deviceBudget(true,true)),'phone.bin')
})
