import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Matrix4,Quaternion,ShaderChunk,Vector3} from 'three'
import {wireLimit,wiresLast} from '../src/thinWires.ts'

test('wires follow the poles in the shared draw without losing a stamp',()=>{
  const turn=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),1.2)
  const stamp=(name:string,x:number,y:number,z:number):[Matrix4,string]=>
    [new Matrix4().compose(new Vector3(),turn,new Vector3(x,y,z)),name]
  const wire=stamp('wire',.021,9,.021),rope=stamp('rope',.026,7,.026)
  const pole=stamp('pole',.2,8,.2),plate=stamp('plate',.5,.5,.01),arm=stamp('arm',.048,.6,.048)
  assert.deepEqual(wiresLast([wire,pole,rope,plate,arm]).map(s=>s[1]),['pole','plate','arm','wire','rope'])
  const solid=[pole,plate,arm]
  assert.equal(wiresLast(solid),solid)
  assert.ok(wireLimit>.026&&wireLimit<.048)
})

test('Three still has the shader hooks that the wire material replaces',()=>{
  assert.ok(ShaderChunk.begin_vertex.includes('transformed'))
  assert.ok(ShaderChunk.opaque_fragment.includes('gl_FragColor'))
})
