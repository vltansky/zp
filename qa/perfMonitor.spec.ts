import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {GpuTimer} from '../src/gpuTimer.ts'
import {bucketIndex,perfMeter,percentileFromHistogram} from '../src/perfMonitor.ts'
import {ShadowCache} from '../src/shadowCache.ts'
import {shadowTaps,sunCascade} from '../src/sunCascade.ts'
import {porchShader} from '../src/porchShader.ts'

test('GpuTimer samples every 5th frame asynchronously, filters outliers and resets cleanly',()=>{
  let nextId=1
  const queries=new Map<number,{ready:boolean;ns:number;deleted:boolean}>()
  const gl={
    QUERY_RESULT_AVAILABLE:0x8867,
    QUERY_RESULT:0x8866,
    getExtension(name:string){return name==='EXT_disjoint_timer_query_webgl2'?{TIME_ELAPSED_EXT:0x88bf}:null},
    createQuery(){const id=nextId++;queries.set(id,{ready:false,ns:0,deleted:false});return id as unknown as WebGLQuery},
    beginQuery(){},
    endQuery(){},
    getQueryParameter(q:WebGLQuery,p:number){
      const entry=queries.get(q as unknown as number)!
      return p===0x8867?entry.ready:entry.ns
    },
    deleteQuery(q:WebGLQuery){queries.get(q as unknown as number)!.deleted=true}
  }
  const timer=new GpuTimer(gl as unknown as WebGL2RenderingContext)
  assert.equal(timer.supported,true)
  // Frames 1..4 do not allocate queries; frame 5 allocates query 1.
  for(let i=0;i<5;i++){timer.begin();timer.end()}
  assert.equal(queries.size,1)
  queries.get(1)!.ready=true;queries.get(1)!.ns=12_000_000 // 12 ms
  // Frame 10 drains query 1 and allocates query 2.
  for(let i=0;i<5;i++){timer.begin();timer.end()}
  assert.equal(queries.get(1)!.deleted,true)
  assert.equal(timer.medianMs(),12)
  // Bogus disjoint outlier (>250 ms) is ignored.
  queries.get(2)!.ready=true;queries.get(2)!.ns=900_000_000
  for(let i=0;i<5;i++){timer.begin();timer.end()}
  assert.equal(timer.medianMs(),12)
  // Reset deletes in-flight queries.
  timer.reset()
  assert.equal(queries.get(3)!.deleted,true)
})

test('perfMeter computes p95 dt, p10 fps, timing averages and stutter counts',()=>{
  const sent:Record<string,string|number>[]=[]
  const m=perfMeter((_e,d)=>{if(d)sent.push(d)},true,4)
  // 90 frames at 16 ms + 8 frames at 40 ms + 2 hitches (300 ms, 600 ms).
  const base={preset:'low' as const,view:'reduced',gpu:'mali',tier:'light' as const,
    gpuMs:11.5,shadowMs:1.2,probeMs:.2,draws:240,tris:510_000,programs:140,geoms:310,textures:170,heapMb:154}
  for(let i=0;i<90;i++)m.frame(.016,true,base)
  for(let i=0;i<8;i++)m.frame(.04,true,base)
  m.frame(.3,true,base)
  m.frame(.6,true,base)
  m.flush()
  assert.equal(sent.length,1)
  const r=sent[0]
  assert.equal(r.weight,4)
  assert.equal(r.tier,'light')
  assert.equal(r.dt_p95_ms,40)
  assert.equal(r.fps_p10,Math.round(1000/16))
  assert.equal(r.gpu_ms,11.5)
  assert.equal(r.shadow_ms,1.2)
  assert.equal(r.probe_ms,.2)
  assert.equal(r.draws,240)
  assert.equal(r.tris_k,510)
  assert.equal(r.stutter_250,2)
  assert.equal(r.stutter_500,1)
  // Unsampled meter emits nothing.
  const offSent:unknown[]=[]
  const off=perfMeter((_e,d)=>offSent.push(d),false,4)
  off.frame(.05,true,base);off.flush()
  assert.equal(offSent.length,0)
  // Histogram boundary sanity.
  const hist=new Uint32Array(40)
  hist[bucketIndex(16.5)]+=95
  hist[bucketIndex(50)]+=5
  assert.equal(percentileFromHistogram(hist,100,.95),17)
  assert.equal(percentileFromHistogram(hist,100,.96),50)
})

test('ShadowCache gradualNear splits static near shadow rebuild across 2 scissor halves without shifting frame-0 actors',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  sun.shadow.autoUpdate=false
  sun.shadow.mapSize.set(1024,1024)
  sun.position.set(10,115,10)
  sun.target.position.set(0,0,0)
  scene.add(sun,sun.target)
  const cascade=sunCascade(scene),far=cascade.shadow
  cascade.set(sun,0)
  const house=new T.Mesh(new T.BoxGeometry(4,4,4))
  house.name='house';house.castShadow=true
  const actors=new T.Group(),car=new T.Mesh(new T.BoxGeometry(4,4,4))
  car.name='car';car.castShadow=true
  actors.add(car)
  scene.add(house,actors)

  const passes:{names:string[];scissorTest:boolean;scissor:number[];targetX:number;cleared:boolean}[]=[]
  const clearFn=()=>{}
  const base=(lights:T.Light[],root:T.Scene)=>{
    for(const light of lights as T.DirectionalLight[]){
      if(!light.shadow.needsUpdate)continue
      const names:string[]=[]
      root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.castShadow&&o.layers.test(light.shadow.camera.layers))names.push(o.name)})
      const map=light.shadow.map as T.WebGLRenderTarget
      passes.push({names,scissorTest:map.scissorTest,scissor:map.scissor.toArray(),targetX:light.target.position.x,cleared:renderer.clear===clearFn})
      light.shadow.needsUpdate=false
    }
  }
  const gl={bindFramebuffer(){},blitFramebuffer(){}}
  const renderer={
    shadowMap:{enabled:true,autoUpdate:true,render:base},clear:clearFn,
    getContext:()=>gl,initRenderTarget(){},setRenderTarget(){},
    getRenderTarget:()=>null,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    properties:{get:()=>({})},state:{setScissorTest(){},bindFramebuffer(){},buffers:{depth:{setMask(){}}}}
  }
  const cache=new ShadowCache(),camera=new T.PerspectiveCamera()
  cache.reduced=true
  cache.gradualNear=true
  cache.install(renderer as unknown as T.WebGLRenderer,sun,far,[actors])
  const run=()=>(renderer.shadowMap.render as unknown as (l:T.Light[],s:T.Scene,c:T.Camera)=>void)([sun],scene,camera)

  // Initial frame builds full static map synchronously.
  sun.shadow.needsUpdate=true;run()
  assert.equal(cache.pending,false)
  assert.equal(passes.length,2)
  assert.equal(passes[0].scissorTest,false)

  // Move sun target by 12 m: frame 0 renders left scissor half [0,0,512,1024] while actors stay at targetX=0.
  passes.length=0
  sun.target.position.set(12,0,0);sun.position.set(22,115,10)
  cache.dirty=true;sun.shadow.needsUpdate=true;run()
  assert.equal(cache.pending,true)
  assert.equal(passes.length,2)
  assert.deepEqual([passes[0].scissorTest,passes[0].scissor,passes[0].targetX,passes[0].cleared],[true,[0,0,512,1024],12,true])
  assert.deepEqual([passes[1].names,passes[1].targetX],[['car'],0])

  // Frame 1 clears & finishes right scissor half [512,0,512,1024], swaps map, and draws actors at targetX=12.
  passes.length=0
  sun.shadow.needsUpdate=true;run()
  assert.equal(cache.pending,false)
  assert.equal(passes.length,2)
  assert.deepEqual([passes[0].scissorTest,passes[0].scissor,passes[0].targetX,passes[0].cleared],[true,[512,0,512,1024],12,true])
  assert.deepEqual([passes[1].names,passes[1].targetX],[['car'],12])
  assert.ok(cache.takeMs()>=0)
})

test('porchShader early-outs inside reflection probes and mobile shadow PCF uses 2 rotated taps',()=>{
  const shader={uniforms:{} as Record<string,unknown>,vertexShader:'',fragmentShader:T.ShaderChunk.meshphysical_frag}
  porchShader(shader as unknown as Parameters<typeof porchShader>[0],false,true)
  assert.ok('inProbe' in shader.uniforms)
  assert.ok(shader.fragmentShader.includes('inProbe<.5&&'))

  assert.equal((shadowTaps(true).match(/texture\(/g)??[]).length,2)
  assert.equal((shadowTaps(false).match(/texture\(/g)??[]).length,4)
})
