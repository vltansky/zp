import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cacheArrayUniforms} from '../src/uniformCache.ts'
import {recolor,uploadFrom0} from '../src/instanceTint.ts'

test('array uniforms reach the GPU once per program until a value changes',()=>{
  const calls:[string,object|null,number[]][]=[]
  const gl={
    uniform4fv:(l:object|null,d:Float32Array)=>{calls.push(['v',l,[...d]])},
    uniformMatrix4fv:(l:object|null,_:boolean,d:Float32Array)=>{calls.push(['m',l,[...d]])}
  } as unknown as WebGL2RenderingContext
  cacheArrayUniforms(gl)
  const a={} as WebGLUniformLocation,b={} as WebGLUniformLocation,data=new Float32Array([1,2,3,4])
  gl.uniform4fv(a,data);gl.uniform4fv(a,data)
  assert.equal(calls.length,1)
  // Another program holds its own copy.
  gl.uniform4fv(b,data)
  assert.equal(calls.length,2)
  // Three reuses one scratch array, so the cache must not alias it.
  data[2]=9
  gl.uniform4fv(a,data);gl.uniform4fv(a,data)
  assert.deepEqual(calls.at(-1),['v',a,[1,2,9,4]])
  assert.equal(calls.length,3)
  data[2]=3
  gl.uniform4fv(a,data)
  assert.equal(calls.length,4)
  // A shorter array overwrites only a prefix and must not look repeated.
  gl.uniform4fv(a,new Float32Array(8));gl.uniform4fv(a,data)
  assert.equal(calls.length,6)
  const m=new Float32Array(32).fill(1),c={} as WebGLUniformLocation
  gl.uniformMatrix4fv(c,false,m);gl.uniformMatrix4fv(c,false,m)
  assert.equal(calls.length,7)
  m[31]=2;gl.uniformMatrix4fv(c,false,m)
  assert.equal(calls.length,8)
})

test('car colours upload only after a change and keep undrawn ranges',()=>{
  const colors=new T.InstancedBufferAttribute(new Float32Array(30).fill(1),3)
  const white=new T.Color(0xffffff),paint=new T.Color(0x8c3732)
  assert.equal(recolor(colors,4,white),false)
  assert.equal(recolor(colors,4,paint),true)
  assert.equal(recolor(colors,4,paint),false)
  uploadFrom0(colors,15)
  assert.equal(colors.version,1)
  // Never drawn, then fewer cars change: the earlier range must survive.
  uploadFrom0(colors,3)
  assert.deepEqual(colors.updateRanges,[{start:0,count:15}])
})
