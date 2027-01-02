import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {ShadowCache} from '../src/shadowCache.ts'
import {sunCascade} from '../src/sunCascade.ts'

// Records what each shadow draw would contain, without a GPU.
function stage(){
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  sun.shadow.autoUpdate=false
  sun.shadow.mapSize.set(1024,1024)
  scene.add(sun)
  const cascade=sunCascade(scene),far=cascade.shadow
  cascade.set(sun,1024)
  const mesh=(name:string,geometry:T.BufferGeometry=new T.BoxGeometry(4,4,4))=>{
    const m=new T.Mesh(geometry)
    m.name=name;m.castShadow=true
    return m
  }
  const leafGeometry=new T.BoxGeometry(4,4,4)
  leafGeometry.setAttribute('crownFoot',new T.Float32BufferAttribute(new Float32Array(24),1))
  const leaf=mesh('leaf',leafGeometry),depth=new T.MeshDepthMaterial()
  depth.userData.sway=true
  leaf.customDepthMaterial=depth
  const houses=Array.from({length:9},(_,i)=>mesh('house'+i)),actors=new T.Group()
  actors.add(mesh('car'))
  scene.add(leaf,...houses,actors)
  const draws:{light:'near'|'far';names:string[];map:unknown;cleared:boolean}[]=[]
  let cleared=false
  const base=(lights:T.Light[],root:T.Scene)=>{
    for(const light of lights as T.DirectionalLight[]){
      const {shadow}=light
      if(!shadow.needsUpdate)continue
      cleared=false
      renderer.clear()
      const names:string[]=[]
      root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.castShadow&&o.layers.test(shadow.camera.layers))names.push(o.name)})
      draws.push({light:light===sun?'near':'far',names,map:shadow.map,cleared})
      shadow.needsUpdate=false
    }
  }
  const gl={bindFramebuffer(){},blitFramebuffer(){}}
  const renderer={
    shadowMap:{enabled:true,autoUpdate:true,render:base},clear(){cleared=true},
    getContext:()=>gl,initRenderTarget(){},setRenderTarget(){},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    properties:{get:()=>({})},state:{setScissorTest(){},bindFramebuffer(){},buffers:{depth:{setMask(){}}}}
  }
  const cache=new ShadowCache(),camera=new T.PerspectiveCamera(),dir=new T.Vector3(0,1,0)
  cache.install(renderer as unknown as T.WebGLRenderer,sun,far,[actors])
  const render=renderer.shadowMap.render as unknown as (lights:T.Light[],scene:T.Scene,camera:T.Camera)=>void
  const frame=()=>{
    draws.length=0
    render([sun,far.light],scene,camera)
    // A full-screen pass has no lights and must not disturb a pending redraw.
    render([],new T.Scene(),camera)
    return draws.slice()
  }
  return {scene,sun,far,cascade,cache,dir,frame}
}

test('a breeze redraws only the leaves over the kept street depth',()=>{
  const {sun,cache,frame}=stage()
  sun.shadow.needsUpdate=true
  const first=frame().filter(d=>d.light==='near')
  assert.equal(first.length,3)
  assert.equal(first[0].names.length,9)
  assert.ok(first[0].cleared&&first[0].names.every(n=>n.startsWith('house')))
  assert.deepEqual(first.slice(1).map(d=>[d.names,d.cleared]),[[['leaf'],false],[['car'],false]])
  assert.equal(new Set(first.map(d=>d.map)).size,3)

  sun.shadow.needsUpdate=true
  assert.deepEqual(frame().map(d=>d.names),[['car']])

  cache.stirred=true
  sun.shadow.needsUpdate=true
  assert.deepEqual(frame().map(d=>d.names),[['leaf'],['car']])
  assert.equal(sun.shadow.map,first[2].map)
})

test('a step along the street spreads the distant shadow over frames and swaps it in whole',()=>{
  const {sun,far,cascade,dir,frame}=stage(),{shadow}=far.light
  const at=(x:number,whole=false)=>cascade.frame(new T.Vector3(x,0,0),dir,1,true,whole)
  at(0)
  const whole=frame()
  assert.equal(whole.length,1)
  assert.equal(whole[0].names.length,11)
  const shown=shadow.map

  at(24)
  assert.ok(far.gradual)
  const drawn:string[]=[]
  for(let i=0;i<far.slices.length;i++){
    assert.equal(shadow.map,shown)
    // Moving on must not restart the map under way.
    if(i)at(48)
    assert.equal(far.light.target.position.x,24)
    const [slice,...rest]=frame()
    assert.equal(rest.length,0)
    assert.equal(slice.cleared,i===0)
    assert.notEqual(slice.map,shown)
    drawn.push(...slice.names)
  }
  assert.deepEqual(drawn.sort(),whole[0].names.sort())
  assert.notEqual(shadow.map,shown)
  assert.ok(!far.building)
  assert.equal(frame().length,0)

  // A jump, a new hour or an exact capture cannot wait.
  at(4800)
  assert.equal(frame()[0].names.length,11)
  cascade.set(sun,1024)
  assert.equal(frame()[0].names.length,11)
  at(4824,true)
  assert.equal(frame()[0].names.length,11)
})

test('weaving across a cell boundary keeps the far map until a committed turn',()=>{
  const {cascade,dir,far,frame}=stage()
  const at=(x:number,revision=1,whole=false)=>cascade.frame(new T.Vector3(x,0,0),dir,revision,true,whole)
  at(0)
  frame()
  for(const x of [11,13,11,13,-11,-13]){
    at(x)
    assert.equal(far.light.shadow.needsUpdate,false)
  }
  at(16)
  assert.ok(far.gradual)
  for(const _ of far.slices)frame()
  at(11)
  assert.equal(far.light.shadow.needsUpdate,false)
  at(11,2)
  assert.ok(far.light.shadow.needsUpdate,'new geometry still invalidates the map')
  at(11,2,true)
  assert.equal(far.light.target.position.x,0,'reference captures snap exactly')
})

test('mobile live play paces actor shadow passes to actorInterval while static rebuilds and steady captures draw immediately',()=>{
  const {sun,cache,frame}=stage()
  cache.gradualNear=true
  cache.actorInterval=1000
  sun.shadow.needsUpdate=true
  assert.ok(frame().some(d=>d.light==='near'&&d.names.includes('car')),'first frame draws actors')
  sun.shadow.needsUpdate=true
  assert.equal(frame().filter(d=>d.light==='near').length,0,'immediate next frame skips actor blit + pass')
  assert.equal(sun.shadow.needsUpdate,false,'clears needsUpdate when pacing skips actor pass')
  // Steady/QA capture mode always draws actors immediately regardless of actorInterval.
  cache.gradualNear=false
  sun.shadow.needsUpdate=true
  assert.ok(frame().some(d=>d.light==='near'&&d.names.includes('car')),'steady capture never skips actor shadows')
})
