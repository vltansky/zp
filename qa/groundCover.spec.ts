import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {applyCover} from '../src/groundCover.ts'

test('north-first vegetation reaches the correct south-first sampler rows without recoloring RGB',()=>{
  const pixels=new Uint8ClampedArray(16).fill(214)
  applyCover(pixels,2,2,String.fromCharCode(0x1f,0x08))
  assert.deepEqual([...pixels],[214,214,214,128,214,214,214,128,214,214,214,0,214,214,214,255])
  assert.throws(()=>applyCover(pixels,2,2,'x'))
})

test('the compiled summer mask covers the aerial grid and treats water as unknown',()=>{
  const data=readFileSync(new URL('../data/green-2016.bin',import.meta.url))
  const pixels=new Uint8ClampedArray(1144*1056*4)
  applyCover(pixels,1144,1056,data.toString('latin1'))
  const external=new Uint8ClampedArray(pixels.length)
  applyCover(external,1144,1056,data)
  assert.deepEqual(external,pixels)
  const sample=(x:number,z:number)=>{
    const j=1055-Math.floor((z+3336)*1056/10563)
    const i=Math.floor((x+4114)*1144/11445)
    return pixels[(j*1144+i)*4+3]
  }
  assert.ok(sample(143.6,-209.41)>sample(80,-472))
  assert.equal(sample(-1200,1900),128)
})
