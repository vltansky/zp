import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {sourceHooks} from './sourceHooks.mjs'

// surface.ts starts fetching images as it loads.
class Picture{addEventListener(){}removeEventListener(){}decode(){return new Promise(()=>{})}}
const element=()=>({width:1,height:1,style:{},addEventListener(){},removeEventListener(){},
  getContext:()=>({fillRect(){},drawImage(){},createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(4*w*h)}),putImageData(){}})})
Object.assign(globalThis,{Image:Picture,document:{createElement:element,createElementNS:element}})
Object.assign(globalThis,{location:{search:'?shaders=early'}})
sourceHooks()

const {chosen,earlyShaders}=await import('../src/earlyShaders.ts')

const box=(x:number,z:number)=>{
  const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial())
  mesh.position.set(x,1,z)
  return mesh
}
function stage(){
  const reports:string[]=[],asked:T.Object3D[][]=[],targets:unknown[]=[]
  let target:unknown=null,flushed=0
  const renderer={
    getRenderTarget:()=>target,
    setRenderTarget:(t:unknown)=>{target=t},
    getContext:()=>({flush(){flushed++}}),
    compile(batch:T.Object3D){const list:T.Object3D[]=[];batch.traverse(o=>list.push(o));asked.push(list);targets.push(target)}
  } as unknown as T.WebGLRenderer
  const cell={i:0,j:0,stone:undefined,covers:[],walls:[],areas:[],water:[],roads:[]}
  const world={at:()=>cell,rooms:new Map()} as unknown as Parameters<typeof earlyShaders>[3]
  const scene=new T.Scene()
  return {asked,targets,scene,renderer,early:earlyShaders(renderer,scene,new T.PerspectiveCamera(62,1.7,.1,1000),world,name=>reports.push(name))!,reports,
    get target(){return target},get flushed(){return flushed}}
}

test('asks only for what the opening street shows',()=>{
  const s=stage(),ahead=box(0,-20),behind=box(0,40),hidden=box(1,-20),lod=new T.LOD()
  hidden.visible=false
  const near=box(0,0),far=box(0,0)
  lod.addLevel(near,0);lod.addLevel(far,100)
  lod.position.set(2,0,-30)
  s.scene.add(ahead,behind,hidden,lod)
  s.early.street({x:0,y:0,z:0,yaw:0})
  assert.deepEqual(new Set(s.asked[0]),new Set([ahead,near]))
})

test('the ground is asked for in the linear buffer, shadowed like a page',()=>{
  const s=stage()
  s.early.ground([10,10])
  const [ground]=s.asked[0] as T.Mesh[]
  assert.equal(s.asked[0].length,1)
  assert.equal(ground.receiveShadow,true)
  assert.match((ground.material as T.Material).customProgramCacheKey(),/^ground(-snow)?$/)
  assert.ok((s.targets[0] as T.WebGLRenderTarget).isWebGLRenderTarget)
  assert.equal(s.target,null)
  assert.equal(s.flushed,1)
})

test('players keep the old order unless a trial share or the address says otherwise',()=>{
  assert.deepEqual(stage().reports,['shaders-early'])
  assert.deepEqual([chosen(''),chosen('?qa'),chosen('',.5,.2),chosen('',.5,.7),chosen('?shaders=late',1),chosen('?shaders=early')],[false,false,true,false,false,true])
})
