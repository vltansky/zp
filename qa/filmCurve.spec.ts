import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {filmCurve} from '../src/filmCurve.ts'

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
