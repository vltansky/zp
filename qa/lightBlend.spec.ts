import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {glow,lightBlend} from '../src/lampGlow.ts'

test('overlapping lights add RGB while preserving wet road and water masks',()=>{
  // Traffic applies the blend to an existing contact material. Driver
  // flares and street lamps pass it at construction time.
  const beam=new T.MeshBasicMaterial()
  beam.setValues(lightBlend)
  for(const material of [beam,new T.MeshBasicMaterial(lightBlend),glow]){
    assert.equal(material.blending,T.CustomBlending)
    assert.equal(material.blendEquation,T.AddEquation)
    assert.equal(material.blendSrc,T.SrcAlphaFactor)
    assert.equal(material.blendDst,T.OneFactor)
    assert.equal(material.blendSrcAlpha,T.ZeroFactor)
    assert.equal(material.blendDstAlpha,T.OneFactor)
  }
})
