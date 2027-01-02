import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {materialSource,materialVariant,setMaterialVisible,syncMaterialVariants} from '../src/materialVariant.ts'

test('materialVariant caches distinct clones per usage key and preserves shader state',()=>{
  const base=new T.MeshStandardMaterial({color:0x445566,roughness:.4})
  base.defines={USE_CLEARCOAT:''}
  const hook=()=>{/* custom shader */}
  base.onBeforeCompile=hook
  base.customProgramCacheKey=()=>'custom-key'
  const marker={tag:'plate-1'}
  base.userData={registration:marker,carPane:true}
  ;(base as T.Material&{defaultAttributeValues?:Record<string,number[]>}).defaultAttributeValues={carWear:[0]}

  const a=materialVariant(base,'noShadow')
  const a2=materialVariant(base,'noShadow')
  const b=materialVariant(base,'inst')

  assert.equal(a,a2)
  assert.notEqual(a,base)
  assert.notEqual(a,b)
  assert.equal(materialSource(a),base)
  assert.equal(materialSource(b),base)
  assert.equal(materialSource(base),base)

  assert.equal(a.onBeforeCompile,hook)
  assert.equal(a.customProgramCacheKey(),'custom-key')
  assert.deepEqual(a.defines,{USE_CLEARCOAT:''})
  assert.equal(a.userData.registration,marker)
  assert.equal(a.userData.carPane,true)
  assert.deepEqual((a as T.Material&{defaultAttributeValues?:Record<string,number[]>}).defaultAttributeValues,{carWear:[0]})
})

test('syncMaterialVariants propagates late shader hooks to existing clones',()=>{
  const base=new T.MeshStandardMaterial({color:0x223344})
  const inst=materialVariant(base,'inst')

  const lateHook=()=>{/* attached after pool creation */}
  base.onBeforeCompile=lateHook
  base.customProgramCacheKey=()=>'vehicle-glass'
  base.defines={USE_CLEARCOAT:''}
  base.userData.arches=[-1,1,.3,.3]
  syncMaterialVariants(base)

  assert.equal(inst.onBeforeCompile,lateHook)
  assert.equal(inst.customProgramCacheKey(),'vehicle-glass')
  assert.deepEqual(inst.defines,{USE_CLEARCOAT:''})
  assert.deepEqual(inst.userData.arches,[-1,1,.3,.3])

  const vBefore=inst.version
  base.emissiveIntensity=1.25
  syncMaterialVariants(base)
  assert.equal(inst.emissiveIntensity,1.25)
  assert.equal(inst.version,vBefore)
})

test('setMaterialVisible hides and restores all cached variants alongside base',()=>{
  const base=new T.MeshStandardMaterial({color:0x334455})
  const batched=materialVariant(base,'batched')
  const inst=materialVariant(base,'inst')
  setMaterialVisible(base,false)
  assert.equal(base.visible,false)
  assert.equal(batched.visible,false)
  assert.equal(inst.visible,false)
  setMaterialVisible(base,true)
  assert.equal(base.visible,true)
  assert.equal(batched.visible,true)
  assert.equal(inst.visible,true)
})
