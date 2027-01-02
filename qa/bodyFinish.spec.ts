import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bodyOf,rimOf,tuningCode} from '../src/tuning.ts'
import {bodyMaterial,untuned} from '../src/tuningFinish.ts'
import {coat} from '../src/carFinish.ts'
import {factoryPaint,paintCar} from '../src/carPaint.ts'

test('body styles share the BODY_FINISH shader key and select their uniform',()=>{
  const base=new T.MeshStandardMaterial({map:new T.Texture()})
  coat(base,'paint',[.42,.5,.58])
  const hood=bodyMaterial(base,tuningCode(0,0,1))
  const stripes=bodyMaterial(base,tuningCode(0,0,2))
  const carbon=bodyMaterial(base,tuningCode(0,0,3))
  assert.notEqual(hood,base)
  assert.notEqual(stripes,hood)
  assert.notEqual(carbon,stripes)
  assert.match(hood.customProgramCacheKey(),/\|body-2$/)
  assert.equal(stripes.customProgramCacheKey(),hood.customProgramCacheKey())
  for(const [material,body] of [[hood,1],[stripes,2],[carbon,3]] as const){
    const shader={uniforms:{},fragmentShader:'#include <roughnessmap_fragment>\n#include <opaque_fragment>'}
    material.onBeforeCompile(shader as never,{} as never)
    assert.equal(shader.uniforms.finishBodyCode.value,body)
    assert.match(shader.fragmentShader,/BODY_FINISH/)
    assert.match(shader.fragmentShader,/finishBodyCode/)
    assert.match(shader.fragmentShader,/enamelled/)
  }
})

test('body finishes apply only to enamel, combine with chrome and restore the painted factory material',()=>{
  const car=new T.Group()
  const enamel=new T.MeshStandardMaterial({color:0x8a9b87})
  coat(enamel,'paint',[.42,.5,.58])
  const body=new T.Mesh(new T.BoxGeometry(2,1,4),enamel)
  body.userData.enamel=0x8a9b87
  const trimMaterial=new T.MeshStandardMaterial({color:0x202020})
  const trim=new T.Mesh(new T.BoxGeometry(2,.1,4),trimMaterial)
  const rimMaterial=new T.MeshStandardMaterial({color:0x555555})
  const rim=new T.Mesh(new T.TorusGeometry(.25,.05),rimMaterial)
  rim.userData.rimSurface=true
  car.add(body,trim,rim)
  const code=tuningCode(0,6,1)
  assert.equal(bodyOf(code),1)
  assert.equal(rimOf(code),6)
  paintCar(car,0xc12428,'',undefined,code)
  const paintedBody=body.material
  assert.notEqual(paintedBody,enamel)
  assert.notEqual(paintedBody,trimMaterial)
  assert.equal(factoryPaint(paintedBody),enamel)
  assert.notEqual(rim.material,rimMaterial)
  assert.equal(trim.material,trimMaterial)

  const peer=car.clone()
  paintCar(peer)
  assert.equal((peer.children[0] as T.Mesh).material,enamel)
  assert.equal((peer.children[1] as T.Mesh).material,trimMaterial)
  assert.equal((peer.children[2] as T.Mesh).material,rimMaterial)

  paintCar(car,0xc12428)
  assert.equal(body.material,untuned(paintedBody))
  assert.equal(body.material.userData.repaint,0xc12428)
  paintCar(car)
  assert.equal(body.material,enamel)
  assert.equal(rim.material,rimMaterial)
})
