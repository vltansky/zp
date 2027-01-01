import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {CourtyardProbe} from '../src/courtyardProbe.ts'
import {leftOut,programReady} from '../src/programReady.ts'
import {StreetProbe} from '../src/streetProbe.ts'

const program=(ready=false)=>({ready,seq:[],usedTimes:1,lookups:0,isReady(){return this.ready},getUniforms(){this.lookups++;return this}})
type Fake=ReturnType<typeof program>

function setup(){
  const drawn:Fake[]=[],programs:Fake[]=[]
  const scene={}
  const renderer={info:{programs},renderBufferDirect(_c:unknown,_s:unknown,_g:unknown,material:Fake){
    if(!renderer.info.programs.includes(material))renderer.info.programs.push(material)
    material.getUniforms()
    drawn.push(material)
  }}
  const draw=(material:Fake,into:unknown=scene)=>renderer.renderBufferDirect(0,into,0,material)
  return {renderer,drawn,draw,gate:programReady(renderer as unknown as T.WebGLRenderer,scene as T.Scene)}
}

test('a mesh waits for its shader instead of freezing the frame',()=>{
  const {gate,draw,drawn}=setup(),p=program()
  gate.active=true
  draw(p);gate.frame();draw(p)
  assert.equal(p.lookups,0)
  assert.equal(gate.skipped,2)
  p.ready=true
  draw(p)
  assert.equal(p.lookups,0,'the first lookup belongs to the start of a frame')
  gate.frame();draw(p)
  assert.deepEqual(drawn,[p])
  assert.equal(gate.waiting,0)
})

test('loading and captures still draw everything at once',()=>{
  const {gate,draw,drawn}=setup(),p=program()
  draw(p)
  assert.deepEqual(drawn,[p])
  gate.active=true;draw(p)
  assert.equal(gate.skipped,0)
})

test('a program outlives its last material',()=>{
  const {gate,draw}=setup(),p=program(true)
  draw(p)
  assert.equal(--p.usedTimes,1)
  assert.equal(gate.waiting,0)
})

test('first lookups share the frame budget',()=>{
  const {renderer}=setup()
  let clock=0
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene,()=>clock),many=[program(true),program(true),program(true)]
  for(const p of many){const lookup=p.getUniforms;p.getUniforms=function(){clock+=2;return lookup.call(this)}}
  renderer.info.programs.push(...many)
  gate.active=true
  gate.frame(3);assert.equal(gate.waiting,1)
  gate.frame(3);assert.equal(gate.waiting,0)
})

test('a restored context is guarded again',()=>{
  const {renderer,gate,draw}=setup()
  gate.active=true
  renderer.info.programs=[]
  gate.frame()
  const p=program()
  draw(p)
  assert.equal(gate.skipped,1)
})

test('real draw errors are not swallowed',()=>{
  const {renderer}=setup()
  renderer.renderBufferDirect=()=>{throw new Error('lost')}
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene)
  gate.active=true
  assert.throws(()=>(renderer.renderBufferDirect as (...a:unknown[])=>void)(0,null),/lost/)
})

test('full-screen passes always draw, shadows wait like the scene',()=>{
  const {gate,draw,drawn}=setup(),post=program(),depth=program()
  gate.active=true
  draw(post,{});draw(depth,null)
  assert.deepEqual(drawn,[post])
  assert.equal(gate.skipped,1)
})

test('a pass knows whether a mesh was left out of it',()=>{
  const {renderer,gate,draw}=setup(),p=program()
  gate.active=true
  const first=leftOut(renderer as unknown as T.WebGLRenderer)
  draw(p)
  assert.equal(first(),true)
  p.ready=true;gate.frame()
  const second=leftOut(renderer as unknown as T.WebGLRenderer)
  draw(p)
  assert.equal(second(),false)
  assert.equal(leftOut({} as T.WebGLRenderer)(),false,'an unguarded renderer draws everything')
})

test('reflections draw an incomplete face again before the next one',()=>{
  const faces:number[]=[],street=new StreetProbe()
  let complete=false
  const shoot=()=>street.update(0,0,'day',true,face=>{faces.push(face);return complete})
  shoot();shoot()
  assert.deepEqual(faces,[0,0])
  complete=true
  for(let i=0;i<6;i++)shoot()
  assert.deepEqual(faces,[0,0,0,1,2,3,4,5])
  assert.equal(street.available,true)
  const yard=new CourtyardProbe(new T.WebGLCubeRenderTarget(4),T.WebGLCoordinateSystem,new T.Vector3())
  yard.update('day',()=>false)
  assert.equal(yard.ready('day'),false)
  for(let i=0;i<3;i++)yard.update('day',()=>true)
  assert.equal(yard.ready('day'),true)
})

test('a car gets its street reflection while shaders keep linking, then a complete one',()=>{
  const street=new StreetProbe();let complete=false,shots=0,swaps=0
  const frame=()=>street.update(0,0,'day',true,()=>{shots++;return complete},()=>{swaps++})
  let frames=0
  while(!street.available&&frames<100){frame();frames++}
  assert.ok(frames<=18,`${frames} frames without a reflection`)
  assert.equal(swaps,1)
  complete=true
  for(let i=0;i<40;i++)frame()
  assert.equal(swaps,2,'the patchy picture is replaced once')
  const settled=shots
  for(let i=0;i<40;i++)frame()
  assert.equal(shots,settled,'a complete picture stays')
})

test('the opening waits until every requested shader is linked',()=>{
  const {gate,draw,drawn}=setup(),a=program(),b=program()
  gate.active=true
  assert.equal(gate.linking,false)
  draw(a);draw(b)
  assert.equal(gate.linking,true)
  a.ready=true
  assert.equal(gate.linking,true)
  b.ready=true
  assert.equal(gate.linking,false)
  gate.frame(Infinity)
  assert.equal(gate.waiting,0)
  draw(a);draw(b)
  assert.deepEqual(drawn,[a,b])
})

test('a wait names whether the picture or a background shader holds it',()=>{
  const {renderer,gate,draw}=setup(),road=program(),car=program()
  gate.active=true
  renderer.info.programs.push(car)
  draw(road)
  assert.equal(gate.blocker,'needed')
  road.ready=true
  assert.equal(gate.blocker,'other','cars still compile beside a finished street')
  assert.equal(gate.linking,true,'the opening waits for them as well')
  car.ready=true
  assert.equal(gate.blocker,undefined)
})

test('a pass inside a held draw is finished',()=>{
  const {renderer,gate,draw,drawn}=setup(),mesh=program(true),inner=program(),other={}
  draw(mesh)
  const lookup=mesh.getUniforms
  // Three filters a new sky while it prepares the first mesh that needs it.
  mesh.getUniforms=function(){renderer.renderBufferDirect(0,other,0,inner);return lookup.call(this)}
  gate.active=true
  draw(mesh)
  assert.deepEqual(drawn,[mesh,inner,mesh])
  assert.equal(inner.lookups,1)
})

test('a phone asks the driver about one shader only now and then and remembers the answer',()=>{
  const {renderer}=setup()
  let clock=0,asked=0
  const p=program(),ask=p.isReady
  p.isReady=function(){asked++;return ask.call(this)}
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene,()=>clock,200)
  renderer.info.programs.push(p)
  for(;clock<1000;clock+=8)assert.equal(gate.linking,true)
  assert.ok(asked<=5,`${asked} questions in a second`)
  p.ready=true;clock+=200
  assert.equal(gate.linking,false)
  const before=asked
  for(let i=0;i<50;i++)assert.equal(gate.linking,false)
  assert.equal(asked,before)
})

test('the loading screen can start linked shaders a few per frame',()=>{
  const {gate,draw,renderer}=setup(),many=Array.from({length:10},()=>program(true))
  renderer.info.programs.push(...many)
  gate.active=true
  gate.frame(Infinity,4)
  assert.equal(gate.waiting,6)
  assert.equal(gate.linking,false,'the driver is done, so the next frame may start at once')
  const missed=leftOut(renderer as unknown as T.WebGLRenderer)
  many.forEach(p=>draw(p))
  assert.equal(missed(),true)
  gate.frame(Infinity,4);gate.frame(Infinity,4)
  assert.equal(gate.waiting,0)
})

test('a stuck shader does not hide the ones the driver has finished',()=>{
  const {gate,draw,renderer,drawn}=setup(),stuck=program(),many=Array.from({length:6},()=>program(true))
  renderer.info.programs.push(stuck,...many)
  gate.active=true
  let frames=0
  while(gate.finished){assert.ok(++frames<5);gate.frame(Infinity,4)}
  assert.equal(frames,2)
  many.forEach(p=>draw(p));draw(stuck)
  assert.deepEqual(drawn,many)
  assert.equal(gate.linking,true)
})

test('a page in use gives one pass only a share of new meshes',()=>{
  let clock=0
  const programs:Fake[]=[],drawn:unknown[]=[],scene={}
  const renderer={info:{programs},renderBufferDirect(_c:unknown,_s:unknown,_g:unknown,material:unknown){clock+=30;drawn.push(material)}}
  const gate=programReady(renderer as unknown as T.WebGLRenderer,scene as T.Scene,()=>clock)
  const meshes=Array.from({length:4},()=>({material:{},geometry:{}}))
  const pass=()=>{gate.frame();for(const m of meshes)renderer.renderBufferDirect(0,scene,m.geometry,m.material)}
  gate.active=true;gate.share=40
  pass()
  assert.equal(drawn.length,2)
  assert.ok(gate.unmet)
  pass()
  assert.equal(drawn.length,6,'the first two draw again and two more join')
  pass()
  assert.equal(drawn.length,10)
  assert.ok(!gate.unmet)
  gate.share=Infinity
  pass()
  assert.equal(drawn.length,14)
})

test('after the last button a loading frame starts linked shaders by time, a phone still four at most',()=>{
  const {renderer}=setup()
  let clock=0
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene,()=>clock)
  const stuck=Array.from({length:5},()=>program()),many=Array.from({length:20},()=>program(true))
  for(const p of many){const lookup=p.getUniforms;p.getUniforms=function(){clock+=2;return lookup.call(this)}}
  renderer.info.programs.push(...stuck,...many)
  gate.active=true
  // Just added, still linking ones in front: no grace and no cap of two questions.
  gate.rehearse(false,true)
  assert.equal(gate.waiting,25-4,'a phone starts at most four in one frame')
  gate.rehearse(false,false)
  // Each start costs 2 ms here, so the 28 ms budget ends the computer's turn after fourteen.
  assert.equal(gate.waiting,21-14,'a computer starts what fits into the budget')
  assert.ok(gate.released>.71&&gate.released<.73,'eighteen of twenty-five started')
})

test('a slow lookup ends the loading frame before the next one',()=>{
  const {renderer}=setup()
  let clock=0
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene,()=>clock)
  const many=Array.from({length:6},()=>program(true))
  for(const p of many){const lookup=p.getUniforms;p.getUniforms=function(){clock+=400;return lookup.call(this)}}
  renderer.info.programs.push(...many)
  gate.active=true
  gate.rehearse(false,true)
  assert.equal(gate.waiting,5)
})

test('the lobby starts only a few linked shaders per frame and not the ones just added',()=>{
  const {renderer}=setup()
  let clock=0
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene,()=>clock)
  const many=Array.from({length:10},()=>program(true))
  renderer.info.programs.push(...many)
  gate.active=true
  gate.rehearse(true,false)
  assert.equal(gate.waiting,10,'a fresh program gets its grace first')
  clock+=30;gate.rehearse(true,false)
  assert.equal(gate.waiting,6,'a computer starts four')
  clock+=30;gate.rehearse(true,true)
  assert.equal(gate.waiting,4,'a phone starts two')
  let lookups=0
  for(const p of many){const lookup=p.getUniforms;p.getUniforms=function(){clock+=20;lookups++;return lookup.call(this)}}
  clock+=30;gate.rehearse(true,false)
  assert.equal(lookups,1,'one slow lookup uses up the lobby frame')
})

test('loading progress counts shaders against the most that waited at once',()=>{
  const {renderer}=setup()
  const gate=programReady(renderer as unknown as T.WebGLRenderer,{} as T.Scene,()=>0)
  assert.equal(gate.released,1)
  renderer.info.programs.push(...Array.from({length:4},()=>program(true)))
  gate.active=true
  assert.equal(gate.released,0)
  gate.frame(Infinity,1)
  assert.equal(gate.released,.25)
  renderer.info.programs.push(program())
  assert.equal(gate.released,0,'the peak stays four; four are waiting again')
})
