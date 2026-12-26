import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BoxGeometry,Color,Group,InstancedMesh,Matrix4,MeshBasicMaterial,Quaternion,ShaderChunk,Vector3} from 'three'
import {coalesceInstanced} from '../src/coalesceInstanced.ts'
import {noWireShadow,wireLimit,wiresLast} from '../src/thinWires.ts'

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

test('overhead spans leave the shadow pass, also after pages are merged',()=>{
  const at=(x:number,y:number,z:number):[Matrix4,Color]=>
    [new Matrix4().compose(new Vector3(),new Quaternion(),new Vector3(x,y,z)),new Color()]
  const box=new BoxGeometry(),paint=new MeshBasicMaterial(),root=new Group()
  for(const stamps of [[at(.021,15,.021),at(.2,8,.2),at(.02,1.5,.02)],[at(.021,12,.021),at(.5,.5,.5)]]){
    const mesh=new InstancedMesh(box,paint,stamps.length)
    wiresLast(stamps).forEach(([m],i)=>mesh.setMatrixAt(i,m))
    mesh.castShadow=true
    noWireShadow(mesh)
    root.add(mesh)
  }
  assert.equal(coalesceInstanced(root),1)
  const merged=root.children[0] as InstancedMesh,pass=(hook:'onBeforeShadow'|'onAfterShadow')=>(merged[hook] as ()=>void)()
  assert.equal(merged.count,5)
  pass('onBeforeShadow')
  // The pole, the plate and the thin fence picket still cast.
  assert.equal(merged.count,3)
  const m=new Matrix4()
  for(let i=0;i<merged.count;i++){merged.getMatrixAt(i,m);assert.ok(m.elements[5]<9)}
  pass('onAfterShadow')
  assert.equal(merged.count,5)
})
