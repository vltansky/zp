import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {crownLamps,fillGrid,fillWash,gridCells,gridStep,lampHeads,lampReach} from '../src/lampGrid.ts'
import {glow} from '../src/lampGlow.ts'
import {porchShader} from '../src/porchShader.ts'

const corner=-gridCells*gridStep/2
const at=(grid:Float32Array,x:number,z:number)=>{
  const k=(Math.floor((z-corner)/gridStep)*gridCells+Math.floor((x-corner)/gridStep))*4
  return [...grid.subarray(k,k+4)]
}

test('every crown along a street finds its own lamp, not only those near the player',()=>{
  const heads=Array.from({length:12},(_,i)=>[-165+30*i,8,0,140]).flat()
  const grid=new Float32Array(gridCells**2*4)
  fillGrid(grid,heads,corner,corner)
  for(let i=0;i<12;i++)assert.equal(at(grid,-165+30*i,5)[0],-165+30*i)
  assert.equal(at(grid,0,lampReach+gridStep*2)[3],0)
  // A lamp outside the grid must not wrap round to the far side.
  fillGrid(grid,[-corner+100,8,0,140],corner,corner)
  assert.ok(grid.every(v=>v===0))
})

test('a roadside head outshines a globe at the same distance',()=>{
  const grid=new Float32Array(gridCells**2*4)
  for(const heads of [[-6,8,2,140,10,4,2,-26],[10,4,2,-26,-6,8,2,140]]){
    fillGrid(grid,heads,corner,corner)
    assert.equal(at(grid,2,2)[3],140)
    assert.equal(at(grid,10,2)[3],-26)
  }
})

test('lit heads are read from the lenses a page draws',()=>{
  const lenses=new T.InstancedMesh(new T.PlaneGeometry(),glow,2)
  lenses.setMatrixAt(0,new T.Matrix4().makeScale(2.94,2.94,2.94).setPosition(1,8,3))
  lenses.setMatrixAt(1,new T.Matrix4().makeScale(2,2,2).setPosition(4,4,6))
  const heads=lampHeads(new T.Group().add(lenses,new T.InstancedMesh(new T.PlaneGeometry(),new T.Material(),1)))
  assert.deepEqual([heads.slice(0,3),heads.slice(4,7)],[[1,8,3],[4,4,6]])
  assert.ok(heads[3]>0&&heads[7]<0)
})

test('the four-light pool no longer lights a crown a second time',()=>{
  const shader={uniforms:{},vertexShader:T.ShaderChunk.meshphysical_vert,fragmentShader:T.ShaderChunk.meshphysical_frag}
  crownLamps(shader as unknown as Parameters<typeof crownLamps>[0])
  assert.ok(shader.vertexShader.includes('texelFetch(lampGrid'))
  assert.ok(shader.fragmentShader.includes('lampFade'))
  assert.ok(!shader.fragmentShader.includes('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'))
})

test('the light on facades points at the lamps, fades with distance and keeps their height',()=>{
  const cells=64,step=gridCells*gridStep/cells,out=new Float32Array(cells**2*4)
  const read=(x:number,z:number)=>{
    const k=(Math.floor((z-corner)/step)*cells+Math.floor((x-corner)/step))*4
    return [...out.subarray(k,k+4)]
  }
  fillWash(out,[4,8,4,140],corner,corner)
  const [u,v,near,height]=read(20,4),[,,far]=read(36,4)
  assert.ok(u<0&&Math.abs(v)<1e-6&&near>far&&far>0)
  assert.ok(Math.abs(height/near-8)<1e-4)
  assert.equal(read(60,4)[2],0)
  const one=read(20,4)[2]
  fillWash(out,[4,8,4,140,36,8,4,140],corner,corner)
  assert.ok(read(20,4)[2]>one*1.9)
  assert.ok(Math.abs(read(20,4)[0])<.01,'lamps on both sides cancel sideways')
  // A lamp outside the field must not wrap round to the far side.
  fillWash(out,[-corner+100,8,0,140],corner,corner)
  assert.ok(out.every(v=>v===0))
})

test('walls read the lamp field and the ground keeps its sixteen samplers',()=>{
  const compile=(wash:boolean)=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:T.ShaderChunk.meshphysical_frag}
    porchShader(shader as unknown as Parameters<typeof porchShader>[0],false,wash)
    return shader.fragmentShader
  }
  assert.ok(compile(true).includes('texture2D(lampWash'))
  assert.ok(!compile(false).includes('lampWash'))
})

test('driving across a grid refresh preserves the facade texel centres',async()=>{
  const {updateLampGrid,washUniforms}=await import('../src/lampGrid.ts')
  const {streetTime}=await import('../src/lampGlow.ts')
  const {lampCorner,lampWash}=washUniforms
  const pitch=gridCells*gridStep/lampWash.value.image.width
  streetTime(0)
  try{
    const heads=[32,8,32,140]
    updateLampGrid(heads,0,0)
    const start=lampCorner.value.clone()
    updateLampGrid(heads,53,5)
    const delta=lampCorner.value.clone().sub(start).divideScalar(pitch)
    assert.ok(delta.x>0&&Number.isInteger(delta.x)&&Number.isInteger(delta.y))
  }finally{streetTime(1)}
})
