import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {citySamples,primeCity} from '../src/primeCity.ts'

test('one mesh stands for each shader, hidden ones included',()=>{
  const scene=new T.Scene(),box=new T.BoxGeometry(),paint=new T.MeshStandardMaterial(),glass=new T.MeshStandardMaterial(),unbuilt=new T.MeshStandardMaterial(),probe=new T.MeshBasicMaterial({colorWrite:false})
  const ids=new Map<T.Material,{id:number}[]>([[paint,[{id:1}]],[glass,[{id:2}]],[probe,[{id:3}]]])
  const first=new T.Mesh(box,paint),again=new T.Mesh(box,paint),parked=new T.InstancedMesh(box,paint,1),hidden=new T.Group()
  const pane=new T.Mesh(box,glass)
  hidden.visible=false
  hidden.add(pane)
  scene.add(first,again,parked,hidden,new T.Mesh(box,unbuilt),new T.Mesh(box,probe))
  assert.deepEqual(citySamples(scene,m=>ids.get(m)??[]),[first,parked,pane])
})

test('a street that leaves while the shaders are built is not drawn, and the rest gets its flags back',async()=>{
  const scene=new T.Scene(),box=new T.BoxGeometry(),ids=new Map<T.Material,number>(),drawn:T.Object3D[]=[]
  const meshes=Array.from({length:12},(_,i)=>{
    const material=new T.MeshStandardMaterial()
    ids.set(material,i)
    return new T.Mesh(box,material)
  })
  scene.add(...meshes)
  meshes[3].visible=false
  const renderer={
    getContext:()=>({isContextLost:()=>false,fenceSync:()=>null}),
    properties:{get:(m:T.Material)=>({programs:new Map([['only',{id:ids.get(m)}]])})},
    getRenderTarget:()=>null,setRenderTarget(){},
    render(pass:T.Scene){drawn.push(...pass.children);meshes[10].removeFromParent()}
  }
  await primeCity(renderer as unknown as T.WebGLRenderer,scene,new T.WebGLRenderTarget(4,4),new T.PerspectiveCamera())
  assert.deepEqual(drawn,meshes.filter((_,i)=>i!==10))
  assert.ok(meshes.every((m,i)=>m.visible===(i!==3)&&m.frustumCulled))
})
