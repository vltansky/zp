import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {Scene,ShaderChunk} from 'three'
import {sunCascade} from '../src/sunCascade.ts'

const optics=readFileSync(new URL('../src/optics.ts',import.meta.url),'utf8')

test('sun shadows use fixed taps instead of per-pixel noise',()=>{
  sunCascade(new Scene())
  const chunk=ShaderChunk.shadowmap_pars_fragment
  const pcf=chunk.slice(chunk.indexOf('float getShadow('),chunk.indexOf('SHADOWMAP_TYPE_VSM',chunk.indexOf('float getShadow(')))
  assert.ok(!pcf.includes('interleavedGradientNoise('),'the shadow hook no longer matches Three')
  assert.equal(pcf.match(/texture\( shadowMap/g)?.length,4)
})

test('the 2x2 offsets cancel under the upsample at every position',()=>{
  // Weights per axis of squareTaps: two bilinear taps over three texels.
  for(let f=0;f<1;f+=.05){
    const low=.75-.5*f,high=.25+.5*f,a=(1-f)/(1.5-f),b=f/(.5+f)
    const texels=[low*a,low*(1-a)+high*(1-b),high*b]
    assert.ok(Math.abs(texels[0]+texels[2]-.5)<1e-9)
    assert.ok(Math.abs(texels[1]-.5)<1e-9)
  }
  assert.equal(optics.match(/\$\{squareStep\}/g)?.length,2)
})

test('material dither stays out of the linear HDR target',()=>{
  assert.ok(ShaderChunk.dithering_fragment.includes('#ifdef DITHERING'))
  assert.ok(optics.includes("replace('#ifdef DITHERING'"))
})

test('post keeps smoothCorners active on mobile and whenever desktop MSAA/TAA are off',()=>{
  assert.match(optics,/useSmooth=\{value:true\}/)
  assert.match(optics,/useSmooth\.value=device\.mobile\|\|\(samples===0&&!active\)/)
  assert.match(optics,/useSmooth\?smoothCorners\(pixel\.rgb\):pixel\.rgb/)
  const resolve=readFileSync(new URL('../src/handheldResolve.ts',import.meta.url),'utf8')
  assert.equal(resolve.includes('useSmooth'),false,'smoothCorners stays pure for standalone tests')
})
