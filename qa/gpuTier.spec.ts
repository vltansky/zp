import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {applyGpuTier,classifyGpu} from '../src/gpuTier.ts'
import {adaptiveLoad,applyAdaptiveLoad,createQualityFallback} from '../src/adaptiveLoad.ts'
import {FrameBudget} from '../src/frameBudget.ts'
import {closest} from '../src/peerCrowd.ts'
import {drivingBudget,lodAt} from '../src/streamPolicy.ts'
import {ShadowCache} from '../src/shadowCache.ts'
import {sunCascade} from '../src/sunCascade.ts'

test('classifyGpu identifies software, integrated Intel, Mali, PowerVR and low Adreno while keeping fast GPUs standard',()=>{
  assert.equal(classifyGpu('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))',false),'software')
  assert.equal(classifyGpu('Microsoft Basic Render Driver',false),'software')
  assert.equal(classifyGpu('ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0)',false),'light')
  assert.equal(classifyGpu('Intel(R) Iris(TM) Plus Graphics 640',false),'light')
  assert.equal(classifyGpu('ANGLE (Intel, Intel(R) Arc(TM) A750 Graphics Direct3D11)',false),'standard')
  assert.equal(classifyGpu('ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11)',false),'standard')
  assert.equal(classifyGpu('Apple M3 Pro',false),'standard')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)',false),'standard')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0)',false),'light')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11)',false),'light')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon R5 Graphics Direct3D11)',false),'light')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon(TM) 610M Direct3D11)',false),'light')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon(TM) 680M Direct3D11)',false),'standard')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon(TM) 780M Direct3D11)',false),'standard')
  assert.equal(classifyGpu('ANGLE (AMD, Radeon RX Vega 56 Direct3D11)',false),'standard')
  assert.equal(classifyGpu('ANGLE (AMD, AMD Radeon Pro 5500M OpenGL Engine)',false),'standard')

  assert.equal(classifyGpu('Mali-G57 MC2',true),'light')
  assert.equal(classifyGpu('Mali-T830',true),'light')
  assert.equal(classifyGpu('Immortalis-G720 MC12',true),'standard')
  assert.equal(classifyGpu('PowerVR Rogue GE8320',true),'light')
  assert.equal(classifyGpu('Adreno (TM) 610',true),'light')
  assert.equal(classifyGpu('Adreno (TM) 619',true),'light')
  assert.equal(classifyGpu('Adreno (TM) 740',true),'standard')
  assert.equal(classifyGpu('Apple GPU',true),'standard')
  assert.equal(classifyGpu('',true),'standard')
})

test('applyGpuTier boots light GPUs on low quality with recoverable level-1 relief and respects QA/override gates',()=>{
  const make=()=>{
    const env={} as T.Texture
    let setCalls=0,reduced=false
    const sky={quality:1,reduce(v:boolean){reduced=v},set(){setCalls++}}
    const budget=new FrameBudget()
    const scene:{environment:T.Texture|null}={environment:env}
    const district={nearLimit:Infinity}
    return {sky,budget,scene,district,env,state:()=>({setCalls,reduced})}
  }

  const light=make()
  assert.equal(applyGpuTier('Mali-G57',true,true,true,light),'light')
  assert.equal(light.sky.quality,0)
  assert.equal(light.state().setCalls,1)
  assert.equal(light.budget.reliefLevel,1)
  assert.equal(light.district.nearLimit,95)
  assert.equal(light.scene.environment,light.env)
  // Level-1 light boot still recovers to level 0 when frames hold 60 FPS.
  for(let i=0;i<240;i++)light.budget.sample(1/60,true,.004)
  assert.equal(light.budget.reliefLevel,0)

  const intelDesktop=make()
  assert.equal(applyGpuTier('Intel(R) UHD Graphics 620',false,true,true,intelDesktop),'light')
  assert.equal(intelDesktop.district.nearLimit,115)

  const gated=make()
  assert.equal(applyGpuTier('Intel(R) UHD Graphics 620',false,false,true,gated),'light')
  assert.equal(gated.sky.quality,1)
  assert.equal(gated.budget.reliefLevel,0)
  assert.equal(gated.district.nearLimit,Infinity)

  const soft=make()
  assert.equal(applyGpuTier('SwiftShader',false,true,true,soft),'software')
  assert.equal(soft.sky.quality,0)
  assert.equal(soft.state().reduced,true)
  assert.equal(soft.scene.environment,null)
  assert.ok(soft.budget.reduced)
})

test('adaptiveLoad progressively scales peers, density, substeps, driveCap and vehicle LOD across relief levels',()=>{
  assert.deepEqual(adaptiveLoad(0,6),{relief:0,peers:6,density:1,substeps:3,driveCap:16,parkedShare:1,parkedRange:1,vehicleLod:1})
  assert.deepEqual(adaptiveLoad(1,6),{relief:1,peers:3,density:.82,substeps:2,driveCap:10,parkedShare:.75,parkedRange:.86,vehicleLod:1.25})
  assert.deepEqual(adaptiveLoad(2,6),{relief:2,peers:2,density:.52,substeps:1,driveCap:5,parkedShare:.5,parkedRange:.72,vehicleLod:1.6})
  assert.deepEqual(adaptiveLoad(3,6),{relief:3,peers:0,density:.32,substeps:1,driveCap:3,parkedShare:.28,parkedRange:.58,vehicleLod:2.1})
  assert.deepEqual(adaptiveLoad(2,4),{relief:2,peers:1,density:.52,substeps:1,driveCap:5,parkedShare:.5,parkedRange:.72,vehicleLod:1.6})

  const traffic={density:1},foot={density:1}
  let peerLimit=-1
  applyAdaptiveLoad(3,traffic,foot,{setPeerLimit(n){peerLimit=n}},6)
  assert.equal(traffic.density,.32)
  assert.equal(foot.density,.32)
  assert.equal(peerLimit,0)
})

test('FrameBudget marks exhausted only on sustained GPU-bound floor saturation and qualityFallback downshifts and recovers once',()=>{
  const gpuStuck=new FrameBudget(1,true)
  // Realistic GPU-bound device: resolution scaling trims frame time (60 -> 36 ms)
  // so FrameBudget reaches the true floor (step=5, level=3) and still misses 31 FPS for 10 s.
  for(let i=0;i<1200;i++)gpuStuck.sample(.024+.044*gpuStuck.scale*gpuStuck.scale,true,.004)
  assert.equal(gpuStuck.steps[0],5)
  assert.equal(gpuStuck.steps[1],3)
  assert.equal(gpuStuck.exhausted,true)

  // Non-floor slow frames (pixel cut did not help -> restored to step=1) must NOT trigger floor exhaustion.
  const nonFloor=new FrameBudget(1,true)
  for(let i=0;i<600;i++)nonFloor.sample(.036,true,.004)
  assert.equal(nonFloor.exhausted,false)

  // Pure CPU-bound throttle (script > 60% of frame) must NOT mark GPU floor exhausted.
  const cpuStuck=new FrameBudget(1,false)
  for(let i=0;i<1200;i++)cpuStuck.sample(.08,true,.07)
  assert.equal(cpuStuck.exhausted,false)

  // Fallback drops quality 1 -> 0 once, resets FrameBudget, and recovers 0 -> 1 once sustained headroom returns.
  let setCalls=0,resizeCalls=0
  const sky={quality:1,set(){setCalls++}}
  const fallback=createQualityFallback(true)
  assert.equal(fallback(gpuStuck.exhausted,sky,gpuStuck,()=>{resizeCalls++}),true)
  assert.equal(sky.quality,0)
  assert.equal(setCalls,1)
  assert.equal(resizeCalls,1)
  assert.equal(gpuStuck.exhausted,false)
  // Sustained >51 FPS on low earns recovery back to medium once.
  for(let i=0;i<1000;i++)gpuStuck.sample(1/60,true,.004)
  assert.equal(gpuStuck.headroom,true)
  assert.equal(fallback(false,sky,gpuStuck,()=>{resizeCalls++}),true)
  assert.equal(sky.quality,1)
  assert.equal(setCalls,2)
  // No second downshift after recovery (prevents oscillation / fighting user).
  assert.equal(fallback(true,sky,gpuStuck,()=>{resizeCalls++}),false)
  assert.equal(sky.quality,1)
})

test('closest.setLimit dynamically demotes full peers down to zero and restores cleanly',()=>{
  const pool=closest<string>(4)
  const items=['a','b','c','d']
  for(let step=0;step<4;step++){
    pool.reset()
    items.forEach((k,i)=>pool.offer(k,(i+1)**2))
    pool.settle()
  }
  assert.equal(items.filter(k=>pool.has(k)).length,4)

  pool.setLimit(1)
  pool.reset()
  items.forEach((k,i)=>pool.offer(k,(i+1)**2))
  pool.settle()
  assert.deepEqual(items.filter(k=>pool.has(k)),['a'])

  pool.setLimit(0)
  pool.reset()
  items.forEach((k,i)=>pool.offer(k,(i+1)**2))
  pool.settle()
  assert.deepEqual(items.filter(k=>pool.has(k)),[])
})

test('drivingBudget caps distant tile catch-up under relief while keeping full collision anchor reserve',()=>{
  // Collision anchor (<32 m) keeps full 16 ms catch-up even when cap=5.
  assert.equal(drivingBudget(20,.1,true,false,10,5),16)
  // Distant road tiles obey the tighter cap so slow frames do not stack 16 ms stalls.
  assert.equal(drivingBudget(20,.1,true,false,80,5),5)
  // lodAt tightens the mid-ring transition when given a smaller mid distance.
  assert.equal(lodAt(250,130,undefined,32,318),1)
  assert.equal(lodAt(250,130,undefined,32,200),2)
})

test('ShadowCache merges swaying canopies into still pass in reduced mode, eliminating leafy pass',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  sun.shadow.autoUpdate=false
  sun.shadow.mapSize.set(1024,1024)
  scene.add(sun)
  const cascade=sunCascade(scene),far=cascade.shadow
  cascade.set(sun,1024)
  const house=new T.Mesh(new T.BoxGeometry(4,4,4))
  house.name='house';house.castShadow=true
  const leafGeo=new T.BoxGeometry(4,4,4)
  leafGeo.setAttribute('crownFoot',new T.Float32BufferAttribute(new Float32Array(24),1))
  const leaf=new T.Mesh(leafGeo)
  leaf.name='leaf';leaf.castShadow=true
  const depth=new T.MeshDepthMaterial()
  depth.userData.sway=true
  leaf.customDepthMaterial=depth
  const actors=new T.Group(),car=new T.Mesh(new T.BoxGeometry(4,4,4))
  car.name='car';car.castShadow=true
  actors.add(car)
  scene.add(house,leaf,actors)
  const draws:{names:string[];cleared:boolean}[]=[]
  let cleared=false
  const base=(lights:T.Light[],root:T.Scene)=>{
    for(const light of lights as T.DirectionalLight[]){
      if(!light.shadow.needsUpdate)continue
      cleared=false;renderer.clear()
      const names:string[]=[]
      root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.castShadow&&o.layers.test(light.shadow.camera.layers))names.push(o.name)})
      draws.push({names,cleared})
      light.shadow.needsUpdate=false
    }
  }
  const gl={bindFramebuffer(){},blitFramebuffer(){}}
  const renderer={
    shadowMap:{enabled:true,autoUpdate:true,render:base},clear(){cleared=true},
    getContext:()=>gl,initRenderTarget(){},setRenderTarget(){},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    properties:{get:()=>({})},state:{setScissorTest(){},bindFramebuffer(){},buffers:{depth:{setMask(){}}}}
  }
  const cache=new ShadowCache(),camera=new T.PerspectiveCamera()
  cache.reduced=true
  cache.install(renderer as unknown as T.WebGLRenderer,sun,far,[actors])
  sun.shadow.needsUpdate=true
  ;(renderer.shadowMap.render as unknown as (l:T.Light[],s:T.Scene,c:T.Camera)=>void)([sun],scene,camera)
  // Reduced mode: 2 draws (still+leaf together, then actors) instead of 3 (still, leafy, actors).
  assert.equal(draws.length,2)
  assert.deepEqual(draws[0].names.sort(),['house','leaf'])
  assert.deepEqual(draws[1].names,['car'])
})
