import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {filmCurve} from '../src/filmCurve.ts'
import {installSkyDome,skyDomeUniforms} from '../src/skyDome.ts'

test('AgX look patches the custom tone mapping hook once',()=>{
  const renderer={toneMapping:T.NoToneMapping,toneMappingExposure:1} as T.WebGLRenderer
  filmCurve(renderer)
  filmCurve(renderer)
  const chunk=T.ShaderChunk.tonemapping_pars_fragment
  assert.equal(renderer.toneMapping,T.CustomToneMapping)
  assert.ok(renderer.toneMappingExposure>1)
  assert.equal(chunk.match(/vec3 CustomToneMapping/g)?.length,1)
  assert.equal(chunk.match(/lookLuma=dot/g)?.length,1)
  // The look sits between the sigmoid and the outset matrix.
  const custom=chunk.slice(chunk.indexOf('vec3 CustomToneMapping'))
  assert.ok(custom.indexOf('agxDefaultContrastApprox')<custom.indexOf('lookLuma')&&custom.indexOf('lookLuma')<custom.indexOf('AgXOutsetMatrix * color'))
})

test('installSkyDome patches BackgroundCubeMaterial once and unwraps renderBufferDirect',()=>{
  let calls=0
  const base=function(){calls++} as unknown as T.WebGLRenderer['renderBufferDirect']
  const renderer={renderBufferDirect:base} as unknown as T.WebGLRenderer
  installSkyDome(renderer)
  assert.ok(T.ShaderLib.backgroundCube.fragmentShader.includes('applySkyHaze'))
  const other={name:'OtherMaterial',uniforms:{}} as unknown as T.ShaderMaterial
  const bg={name:'BackgroundCubeMaterial',uniforms:{}} as unknown as T.ShaderMaterial
  renderer.renderBufferDirect({} as never,{} as never,{} as never,other,{} as never,null)
  assert.notEqual(renderer.renderBufferDirect,base)
  renderer.renderBufferDirect({} as never,{} as never,{} as never,bg,{} as never,null)
  assert.equal(bg.uniforms.skyAtmosphereLut,skyDomeUniforms.skyAtmosphereLut)
  assert.equal(renderer.renderBufferDirect,base,'must unwrap immediately after binding')
  assert.equal(calls,2)
})
