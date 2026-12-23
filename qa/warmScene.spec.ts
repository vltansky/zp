import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {warmScene} from '../src/warmScene.ts'

for(const failure of [false,true])test('warm draws upload visible geometry and restore state '+(failure?'on failure':'before play'),async()=>{
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.1,100)
  const material=new T.MeshStandardMaterial(),shape=new T.BoxGeometry()
  shape.setDrawRange(3,21)
  const instances=new T.InstancedMesh(shape,material,17)
  instances.position.z=-5
  const child=new T.Mesh(shape,material)
  instances.add(child)
  const sun=new T.DirectionalLight()
  sun.castShadow=true
  const hidden=new T.Mesh(new T.BoxGeometry(),material)
  hidden.position.z=9
  const custom=new T.Mesh(new T.BoxGeometry(),material)
  custom.position.z=-2
  custom.onBeforeRender=()=>{}
  scene.add(instances,sun,hidden,custom)
  const original=instances.children
  scene.fog=new T.FogExp2()
  const shadowMap={autoUpdate:true,needsUpdate:true}
  const rect=new T.Vector4(0,0,390,844),target=new T.WebGLRenderTarget(48,48)
  let calls=0,polls=0,deleted=0
  const renderer={
    shadowMap,info:{programs:[]},
    getContext:()=>({
      TIMEOUT_EXPIRED:1,fenceSync:()=>({}),flush:()=>{},
      clientWaitSync(_sync:unknown,flags:number,timeout:number){
        assert.equal(flags,0)
        assert.equal(timeout,0)
        // A street frame and a device rotation can occur between polls.
        assert.deepEqual(rect.toArray(),polls?[0,0,844,390]:[0,0,390,844])
        rect.set(0,0,844,390)
        return ++polls
      },
      deleteSync(){deleted++}
    }),
    compileAsync:async()=>{},
    getRenderTarget:()=>target,getViewport:(r:T.Vector4)=>r.copy(rect),
    setViewport:(...a:[number,number,number,number]|[T.Vector4])=>a.length===1?rect.copy(a[0]):rect.set(...a),
    render(pass:T.Scene){
      calls++
      assert.deepEqual(pass.children.slice(1),[instances,child,custom])
      const proxy=pass.children[0]
      assert.ok(proxy instanceof T.DirectionalLight&&proxy!==sun)
      assert.deepEqual(proxy.shadow.mapSize.toArray(),[48,48])
      assert.equal(pass.fog,scene.fog)
      assert.equal(pass.environment,scene.environment)
      assert.equal(pass.matrixWorldAutoUpdate,false)
      assert.equal(instances.count,17)
      assert.equal(instances.children.length,0)
      assert.deepEqual(shape.drawRange,{start:3,count:21})
      assert.equal(sun.shadow.map,null)
      assert.deepEqual(target.viewport.toArray(),[0,0,48,48])
      assert.deepEqual(rect.toArray(),[0,0,390,844])
      if(failure)throw Error('Interrupted draw')
    }
  }
  const pending=warmScene(renderer as unknown as T.WebGLRenderer,scene,cam)
  if(failure)await assert.rejects(pending,/Interrupted draw/)
  else (await pending)()
  assert.equal(calls,1)
  assert.equal(polls,failure?0:2)
  assert.equal(deleted,failure?0:1)
  assert.equal(instances.children,original)
  assert.equal(instances.parent,scene)
  assert.equal(child.parent,instances)
  assert.equal(instances.count,17)
  assert.deepEqual(shape.drawRange,{start:3,count:21})
  assert.deepEqual(shadowMap,{autoUpdate:true,needsUpdate:true})
  assert.deepEqual(rect.toArray(),failure?[0,0,390,844]:[0,0,844,390])
})

test('only an active shadow pass needs depth variants',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const sun=new T.DirectionalLight(),mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial())
  scene.add(sun,mesh)
  mesh.castShadow=true
  mesh.position.z=10
  let depths=0
  const renderer={
    shadowMap:{enabled:true},info:{programs:[]},
    compileAsync:async(batch:T.Group)=>{
      for(const mesh of batch.children)if(mesh instanceof T.Mesh&&mesh.material instanceof T.MeshDepthMaterial)depths++
    },
    getRenderTarget:()=>({}),getViewport:()=>new T.Vector4(),setViewport(){}
  }
  for(const [visible,cast] of [[true,false],[false,true],[true,true]]){
    sun.visible=visible
    sun.castShadow=cast
    depths=0
    const release=await warmScene(renderer as unknown as T.WebGLRenderer,scene,camera)
    release()
    assert.equal(depths,visible&&cast?1:0)
  }
})

test('direct warmup submits visible points and lines individually without shrinking the viewport',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const points=new T.Points(new T.BoxGeometry()),lines=new T.LineSegments(new T.BoxGeometry())
  points.position.z=lines.position.z=-5
  scene.add(points,lines)
  const seen:T.Object3D[]=[]
  const viewport=new T.Vector4(0,0,200,450)
  const renderer={
    info:{programs:[]},shadowMap:{enabled:false},
    compileAsync:async()=>{},getContext:()=>({fenceSync:()=>null}),
    getRenderTarget:()=>null,getViewport:()=>viewport,
    setViewport:()=>assert.fail('direct warmup must not override the screen viewport'),
    render:(pass:T.Scene)=>{
      assert.equal(pass.children.length,1)
      seen.push(pass.children[0])
    }
  }
  const release=await warmScene(renderer as unknown as T.WebGLRenderer,scene,camera)
  release()
  assert.deepEqual(seen,[points,lines])
})

test('street handoff warms visible textures once and leaves off-camera ones for later',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.1,100)
  const front=new T.Texture({width:1,height:1}),rear=new T.Texture({width:1,height:1})
  for(const [map,z] of [[front,-4],[front,-8],[rear,4]] as const){
    const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({map}))
    mesh.position.z=z
    scene.add(mesh)
  }
  const uploads:T.Texture[]=[]
  const renderer={
    info:{programs:[]},shadowMap:{enabled:false},compileAsync:async()=>{},
    initTexture:(texture:T.Texture)=>uploads.push(texture)
  }
  const release=await warmScene(renderer as unknown as T.WebGLRenderer,scene,camera,false,true)
  release()
  assert.deepEqual(uploads,[front])
  assert.equal(scene.children.length,3)
})
