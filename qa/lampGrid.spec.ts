import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {crownLamps,fillGrid,gridCells,gridStep,lampHeads,lampReach} from '../src/lampGrid.ts'
import {glow} from '../src/lampGlow.ts'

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
