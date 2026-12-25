import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {HiddenDraws,margin} from '../src/hiddenDraws.ts'

// A graphics card that answers a frame later: `covered` says what it saw.
function stage(){
  const scene=new T.Scene(),root=new T.Group(),near=new T.Mesh(new T.BoxGeometry(4,4,4)),far=new T.Mesh(new T.BoxGeometry(4,4,4))
  near.position.z=-20;far.position.z=-60
  root.add(near,far);scene.add(root);scene.updateMatrixWorld(true)
  const camera=new T.PerspectiveCamera(60,1,.1,1000);camera.updateMatrixWorld(true)
  const program={},answers=new Map<object,boolean>()
  let covered=(_middle:T.Vector3)=>false,low=new T.Vector3(),high=new T.Vector3(),asking:object|null=null,boxes=0
  const gl={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,CURRENT_PROGRAM:3,
    getParameter:()=>program,
    getUniformLocation:(_:object,name:string)=>name,
    uniform3f(place:string,x:number,y:number,z:number){(place==='low'?low:high).set(x,y,z)},
    createQuery:()=>({}),deleteQuery(){},
    beginQuery(_:number,q:object){asking=q},
    endQuery(){asking=null},
    drawElements(){boxes++;answers.set(asking!,!covered(low.clone().add(high).multiplyScalar(.5)))},
    getQueryParameter:(q:object,what:number)=>what===1?true:answers.get(q)
  }
  const cast:string[]=[],renderer={
    getContext:()=>gl,
    properties:{get:()=>({currentProgram:{program}})},
    shadowMap:{render(){cast.push([near,far].filter(m=>m.visible).length+'')}}
  } as unknown as T.WebGLRenderer
  const hidden=new HiddenDraws(renderer,scene,()=>[root]),box=scene.children.find(o=>o.name==='hidden-draws') as T.Mesh
  let seen:boolean[]=[]
  const frame=(cut=0)=>{
    hidden.begin(camera,cut)
    seen=[near.visible,far.visible]
    renderer.shadowMap.render([],scene,camera)
    if(box.visible)box.onAfterRender(renderer,scene,camera,box.geometry,box.material as T.Material,null as unknown as T.Group)
    hidden.end()
    return seen
  }
  return {frame,camera,near,far,cast,hidden,get boxes(){return boxes},set covered(f:typeof covered){covered=f}}
}
const behind=(p:T.Vector3)=>p.z<-40

test('a covered mesh leaves the picture and keeps its shadow',()=>{
  const s=stage();s.covered=behind
  for(let i=0;i<24;i++)s.frame()
  assert.deepEqual(s.frame(),[true,false])
  assert.equal(s.hidden.count,1)
  assert.ok(s.cast.every(n=>n==='2'),'shadows draw both meshes')
  assert.ok(s.near.visible&&s.far.visible,'nothing stays hidden after the frame')
})
test('one sight of the box brings the mesh back',()=>{
  const s=stage();s.covered=behind
  for(let i=0;i<24;i++)s.frame()
  s.covered=()=>false
  let waited=0
  while(!s.frame()[1])waited++
  assert.ok(waited<=2,`shown after ${waited} frames`)
})
test('a jump shows everything and drops the answers from the old street',()=>{
  const s=stage();s.covered=behind
  for(let i=0;i<24;i++)s.frame()
  assert.deepEqual(s.frame(1),[true,true])
  assert.deepEqual(s.frame(1),[true,true])
  for(let i=0;i<24;i++)s.frame(1)
  s.camera.position.x=30;s.camera.updateMatrixWorld(true)
  assert.deepEqual(s.frame(1),[true,true])
})
test('a mesh around the eye or off screen is never asked about',()=>{
  const s=stage();s.covered=()=>true
  s.camera.position.z=-20;s.camera.rotation.y=Math.PI;s.camera.updateMatrixWorld(true)
  for(let i=0;i<24;i++)assert.deepEqual(s.frame(),[true,true])
  assert.equal(s.boxes,0)
})
test('boxes grow with distance and speed',()=>{
  assert.ok(margin(10,0)<margin(100,0))
  assert.ok(margin(100,0)<margin(100,.5))
  assert.ok(margin(300,5)<60)
})
test('a car behind the houses is covered until it can be seen',()=>{
  const s=stage(),car={};let x=0
  const step=(n:number,cut=0)=>{let last=false;for(let i=0;i<n;i++){last=s.hidden.covers(car,s.camera,x,0,-60,2.6,2);s.frame(cut)}return last}
  s.covered=behind
  assert.equal(step(1),false,'nothing is known about a new car')
  assert.equal(step(24),true)
  x+=.3
  assert.equal(step(1),true,'driving on behind the house')
  s.covered=()=>false
  assert.equal(step(4),false)
  s.covered=behind
  assert.equal(step(24),true)
  x+=30
  assert.equal(step(1),false,'the car was moved to another street')
  assert.equal(step(24),true)
  s.camera.position.x=30;s.camera.updateMatrixWorld(true)
  assert.equal(step(1),false,'the eye jumped')
})
test('a car shows in the first frame after the answer',()=>{
  const s=stage(),car={};s.covered=behind
  const ask=()=>s.hidden.covers(car,s.camera,0,0,-60,2.6,2)
  for(let i=0;i<24;i++){ask();s.frame()}
  s.covered=()=>false
  assert.equal(ask(),true);s.frame()
  assert.equal(ask(),false)
})
test('a car nobody asks about for a while starts anew',()=>{
  const s=stage(),car={};s.covered=behind
  for(let i=0;i<24;i++){s.hidden.covers(car,s.camera,0,0,-60,2.6,2);s.frame()}
  s.frame();s.frame()
  assert.equal(s.hidden.covers(car,s.camera,0,0,-60,2.6,2),false)
})
