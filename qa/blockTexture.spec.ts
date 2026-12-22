import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compress,decompress,halve,levelBytes} from '../src/blockTexture.ts'

function psnr(size:number,at:(x:number,y:number)=>number[]){
  const pixels=new Uint8Array(size*size*4)
  for(let i=0;i<size*size;i++)pixels.set([...at(i%size,i/size|0),255],i*4)
  const data=new Uint8Array(levelBytes(size))
  assert.equal(compress(pixels,size,data),data.length)
  const back=decompress(data,size)
  let error=0
  for(let i=0;i<pixels.length;i++){
    if(i%4===3)assert.equal(back[i],255)
    error+=(pixels[i]-back[i])**2
  }
  return error?10*Math.log10(255**2*size*size*3/error):Infinity
}

test('flat, grey and one-hue blocks survive BC7 without a visible error',()=>{
  // Odd levels are exact. Even ones are off by one because of the shared low bit.
  for(const v of [1,97,255])assert.equal(psnr(8,()=>[v,v,v]),Infinity)
  assert.ok(psnr(8,()=>[0,128,254])>=48)
  assert.ok(psnr(16,(x,y)=>[x*8+y,x*8+y,x*8+y])>42)
  assert.ok(psnr(16,(x,y)=>[60+x*3+y*2,50+x*2.4+y*1.6,40+x*1.5+y])>42)
})

test('blocks starting from either end of the ramp decode the same way',()=>{
  assert.ok(psnr(4,x=>[x*80,x*80,x*80])>30)
  assert.ok(psnr(4,x=>[240-x*80,240-x*80,240-x*80])>30)
})

test('mip levels average light, not sRGB codes, down to one texel',()=>{
  const pixels=new Uint8Array([0,0,0,255,255,255,255,255,255,255,255,255,0,0,0,255])
  assert.deepEqual([...halve(pixels,2)],[188,188,188,255])
  const last=new Uint8Array(levelBytes(1))
  compress(new Uint8Array([33,65,129,255]),1,last)
  assert.deepEqual([...decompress(last,4).subarray(0,4)],[33,65,129,255])
})
