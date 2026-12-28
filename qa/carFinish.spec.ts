import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {importSource} from './mount.mjs'

test('projected doors share one program and retain separate trim textures',async()=>{
  const {coat,reflectCars}=await importSource("export {coat,reflectCars} from './src/carFinish.ts'")
  class Path {moveTo(){} lineTo(){}}
  const ctx={scale(){},translate(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(){}}
  const materials=['material_12','.019','plain','CarBody'].map(name=>{
    const m=new T.MeshStandardMaterial({name})
    coat(m,'paint')
    return m
  })
  // Stub just the drawing surface. Each material still creates its own real Three texture.
  const saved={document:globalThis.document,Path2D:globalThis.Path2D}
  try{
    Object.assign(globalThis,{Path2D:Path,document:{createElement:()=>({getContext:()=>ctx})}})
    reflectCars({})
  }finally{Object.assign(globalThis,saved)}
  const [a,b,plain,classic]=materials.map(m=>m.customProgramCacheKey())
  assert.equal(a,b)
  assert.notEqual(a,plain)
  assert.notEqual(a,classic)
  const [left,right]=materials.map(m=>{
    const s={...T.ShaderLib.standard,uniforms:{}} as T.WebGLProgramParametersWithUniforms
    m.onBeforeCompile(s,{} as T.WebGLRenderer)
    return s
  })
  assert.equal(left.vertexShader,right.vertexShader)
  assert.equal(left.fragmentShader,right.fragmentShader)
  assert.ok(left.uniforms.doorTrim.value.isTexture&&right.uniforms.doorTrim.value.isTexture)
  assert.notEqual(left.uniforms.doorTrim.value,right.uniforms.doorTrim.value)
})
