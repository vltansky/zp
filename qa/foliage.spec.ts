import assert from 'node:assert/strict'
import {test} from 'node:test'
import {build} from 'esbuild'
import * as T from 'three'

// Minimal canvas/document stub so foliage, streetBatch, and thickets can be
// exercised directly in Node without launching Chrome.
function stubDom(){
  const prevDoc=globalThis.document
  const grad={addColorStop(){}}
  const ctx=new Proxy({},{
    get(_,prop){
      if(prop==='createRadialGradient'||prop==='createLinearGradient')return ()=>grad
      if(prop==='getImageData')return (_x:number,_y:number,w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4)})
      return ()=>{}
    }
  })
  const canvas=()=>({width:64,height:64,getContext:()=>ctx,addEventListener(){},removeEventListener(){}})
  ;(globalThis as {document?:unknown}).document={createElement:canvas,createElementNS:canvas}
  return ()=>{(globalThis as {document?:unknown}).document=prevDoc}
}

type VegetationBundle={
  CrownArrivals:typeof import('../src/crownDetail.ts').CrownArrivals
  FineCrowns:typeof import('../src/crownDetail.ts').FineCrowns
  crownSprays:T.BufferGeometry
  fineStrength:T.IUniform<number>
  leaves:T.MeshStandardMaterial[]
  leafShadow:(m:T.Material)=>T.Material|undefined
  fineLeaves:T.MeshStandardMaterial
  unifiedLeaves:T.MeshStandardMaterial
  shootLeaves:T.MeshStandardMaterial
  Batch:typeof import('../src/streetBatch.ts').Batch
  winterBrush:typeof import('../src/winterBrush.ts').winterBrush
  thickets:typeof import('../src/thickets.ts').thickets
  spruceTips:typeof import('../src/squareSpruce.ts').spruceTips
}

let bundlePromise:Promise<VegetationBundle>|undefined
function loadVegetation():Promise<VegetationBundle>{
  return bundlePromise??=(async()=>{
    const result=await build({
      stdin:{
        contents:`
          export {CrownArrivals,FineCrowns} from './src/crownDetail.ts'
          export {crownSprays} from './src/crownGeometry.ts'
          export {fineStrength,leaves,leafShadow,shootLeaves,fineLeaves,unifiedLeaves} from './src/foliage.ts'
          export {Batch} from './src/streetBatch.ts'
          export {winterBrush} from './src/winterBrush.ts'
          export {thickets} from './src/thickets.ts'
          export {spruceTips} from './src/squareSpruce.ts'
        `,
        resolveDir:process.cwd(),
        loader:'ts'
      },
      bundle:true,
      format:'esm',
      write:false,
      plugins:[{
        name:'stub-assets',
        setup(b){
          b.onResolve({filter:/^three(\/.*)?$/},args=>({path:import.meta.resolve(args.path),external:true}))
          b.onResolve({filter:/^\.\/surface\.ts$/},args=>({path:args.path,namespace:'surface-stub'}))
          b.onLoad({filter:/.*/,namespace:'surface-stub'},()=>({
            contents:`import * as T from 'three'; export const texture=()=>new T.Texture();`,
            loader:'js'
          }))
          b.onResolve({filter:/\?worker/},args=>({path:args.path,namespace:'worker-stub'}))
          b.onLoad({filter:/.*/,namespace:'worker-stub'},()=>({
            contents:'export default class WorkerStub {}',
            loader:'js'
          }))
          b.onLoad({filter:/\.(png|webp|jpg|jpeg)$/},args=>({
            contents:`export default ${JSON.stringify(args.path)}`,
            loader:'js'
          }))
        }
      }]
    })
    const code=result.outputFiles[0].text
    const url='data:text/javascript;base64,'+Buffer.from(code).toString('base64')
    return import(url) as Promise<VegetationBundle>
  })()
}

type ShaderArg=Parameters<T.Material['onBeforeCompile']>[0]
type RendererArg=Parameters<T.Material['onBeforeCompile']>[1]

function compileHook(m:T.Material){
  const shader={
    uniforms:{},
    vertexShader:'#include <begin_vertex>',
    fragmentShader:'#include <map_fragment>\n#include <alphatest_fragment>\n#include <normal_fragment_begin>\n#include <lights_fragment_end>'
  } as ShaderArg
  m.onBeforeCompile(shader,{} as RendererArg)
  return shader
}

test('foliage color shaders gate clump loops, leaf normals, and near-crown scattering by distance',async()=>{
  const restore=stubDom()
  try{
    const {leaves,leafShadow,shootLeaves}=await loadVegetation()

    assert.equal(leaves.length,12)
    for(const [i,m] of leaves.entries()){
      const s=compileHook(m)
      assert.ok(s.uniforms.crownNormal,'crownNormal uniform preserved for '+i)
      assert.ok(s.uniforms.leafNormal,'leafNormal uniform preserved for '+i)
      assert.ok(s.fragmentShader.includes('float detailFade=1.-smoothstep(45.,110.,viewDist);'))
      // Leaf normal-map fetch and roughness modulation are gated by detailFade.
      const normalBranch=s.fragmentShader.indexOf('if(detailFade>0.){')
      const normalFetch=s.fragmentShader.indexOf('texture2D(leafNormal,vMapUv)')
      assert.ok(normalBranch>0&&normalFetch>normalBranch,'leafNormal gated by detailFade for '+i)
      // Near-crown underside scattering and sun height are gated.
      assert.ok(s.fragmentShader.includes('if(sunHeight>0.){'))
      assert.ok(s.fragmentShader.includes('if(nearCrown>0.){'))
      // Lobed broadleaf species skip clump() on transparent, edge-on, or far (>110 m) fragments.
      if(i<4){
        const rimIdx=s.fragmentShader.indexOf('diffuseColor.a*=smoothstep(.12,.48,facing);')
        const clumpGate=s.fragmentShader.indexOf('if(detailFade>0.&&diffuseColor.a>=alphaTest){')
        const clumpCall=s.fragmentShader.indexOf('clump(vMapUv)')
        assert.ok(rimIdx>0&&clumpGate>rimIdx&&clumpCall>clumpGate,'clump gated after alpha culling for '+i)
      }
      // All 12 species share one lightweight shadow depth shader without clump Voronoi.
      const depth=leafShadow(m)
      assert.ok(depth,'leafShadow exists for '+i)
      assert.equal(depth.customProgramCacheKey(),'leaf-depth')
      const ds=compileHook(depth)
      assert.ok(ds.vertexShader.includes('windTime')&&ds.vertexShader.includes('crownFoot'))
      assert.ok(!ds.fragmentShader.includes('clump('),'shadow depth skips clump() for '+i)
      assert.ok(!ds.fragmentShader.includes('crownNormal'),'shadow depth skips crownNormal for '+i)
    }

    // Paired 3D leaf shoots omit redundant shadow casting.
    assert.equal(shootLeaves.userData.thin,true)
    assert.equal(shootLeaves.userData.noShadow,true)
    assert.equal(leafShadow(shootLeaves),undefined)
    // Three adds the sky light in this chunk. The shoots once dropped it, went
    // black in shade and carried a pale texture to make up for it in the sun.
    assert.ok(compileHook(shootLeaves).fragmentShader.includes('#include <lights_fragment_end>'))
  }finally{
    restore()
  }
})

test('Batch.finish skips shadow casting for shootLeaves and skips depth material on non-casters',async()=>{
  const restore=stubDom()
  try{
    const {Batch,leaves,leafShadow,shootLeaves}=await loadVegetation()

    const geo=new T.PlaneGeometry()
    const q=new T.Quaternion()

    const nearBatch=new Batch()
    nearBatch.stamp(geo,leaves[0],0,5,0,4,6,1,q,0xffffff)
    nearBatch.stamp(geo,shootLeaves,0,5,0,4,6,4,q,0xffffff)
    const nearGroup=nearBatch.finish(true,false,false)
    const nearMeshes=nearGroup.children.filter((c):c is T.InstancedMesh=>c instanceof T.InstancedMesh)
    const leafMesh=nearMeshes.find(m=>m.material===leaves[0])!
    const shootMesh=nearMeshes.find(m=>m.material===shootLeaves)!
    assert.equal(leafMesh.castShadow,true)
    assert.equal(leafMesh.customDepthMaterial,leafShadow(leaves[0]))
    assert.equal(shootMesh.castShadow,false)
    assert.equal(shootMesh.customDepthMaterial,undefined)

    const farBatch=new Batch()
    farBatch.stamp(geo,leaves[0],0,5,0,4,6,1,q,0xffffff)
    const farGroup=farBatch.finish(false,false,false)
    const farMesh=farGroup.children[0] as T.InstancedMesh
    assert.equal(farMesh.castShadow,false)
    assert.equal(farMesh.customDepthMaterial,undefined)
  }finally{
    restore()
  }
})

test('thickets halve card count at LOD 2 while preserving LOD 0 and LOD 1 coverage',async()=>{
  const restore=stubDom()
  try{
    const {thickets,spruceTips}=await loadVegetation()

    // Two natural woodland patches (height 4 m, bit 15 set so they need no stem).
    const encoded=btoa(String.fromCharCode(4,4*4+128,12,4*4+128))
    const cell={i:0,j:0,woodland:encoded,areas:[],edges:[],items:[],water:[]} as unknown as import('../src/geography.ts').Cell
    const world={height:()=>0} as unknown as import('../src/geography.ts').World

    const countCards=(lod:number)=>{
      let stamps=0
      const batch={
        stamp(){stamps++},
        shadow(){}
      } as unknown as import('../src/street.ts').Batch
      for(const _ of thickets(batch,world,cell,lod,[],[],()=>true)){}
      return stamps
    }

    assert.equal(countCards(0),4)
    assert.equal(countCards(1),4)
    assert.equal(countCards(2),2)

    cell.water.push(()=>false)
    assert.equal(countCards(0),4)
    cell.stone=new Uint8Array(33*33).fill(198)
    assert.equal(countCards(0),6)
    assert.equal(countCards(1),6)
    assert.equal(countCards(2),2)

    // Spruce needle fans are marked thin so paired backed fir cards own shadow casting.
    const stamped:T.Material[]=[]
    const spruceBatch={stamp(_g:T.BufferGeometry,m:T.Material){stamped.push(m)}} as unknown as import('../src/street.ts').Batch
    spruceTips(spruceBatch,0,0,0,10,4,new T.Quaternion())
    assert.equal(stamped[0].userData.thin,true)
  }finally{
    restore()
  }
})

test('near and distant crowns split pixels without pushing opaque leaves through alphaTest',async()=>{
  const restore=stubDom()
  try{
    const {leaves,unifiedLeaves,shootLeaves,fineLeaves}=await loadVegetation()
    for(const material of [...leaves,unifiedLeaves,shootLeaves,fineLeaves]){
      const {fragmentShader}=compileHook(material)
      assert.doesNotMatch(fragmentShader,/diffuseColor\.a\s*\*=\s*coverage/)
      assert.ok(fragmentShader.includes(material===fineLeaves?'leafNoise>=coverage':'leafNoise<1.-coverage'))
      assert.ok(fragmentShader.includes('#include <alphatest_fragment>'))
    }
  }finally{restore()}
})

test('a promoted page fades only its own shoots and releases the temporary material',async()=>{
  const restore=stubDom()
  try{
    const {CrownArrivals,crownSprays,shootLeaves}=await loadVegetation()
    const fades=new CrownArrivals(),group=new T.Group()
    const mesh=new T.InstancedMesh(crownSprays,shootLeaves,1)
    new T.Scene().add(group.add(mesh))
    for(const evict of [false,true]){
      fades.start(group)
      const m=mesh.material,shader=compileHook(m)
      let disposed=false
      m.addEventListener('dispose',()=>{disposed=true})
      assert.equal(m.customProgramCacheKey(),shootLeaves.customProgramCacheKey())
      assert.match(shader.vertexShader,/coverage=leafArrival\*/)
      assert.equal(shader.uniforms.leafArrival.value,0)
      fades.update(.275)
      assert.equal(shader.uniforms.leafArrival.value,.5)
      assert.equal(compileHook(shootLeaves).uniforms.leafArrival.value,1)
      if(evict)group.removeFromParent()
      fades.update(evict?0:.275)
      assert.equal(disposed,true)
      assert.equal(mesh.material,shootLeaves)
    }
  }finally{restore()}
})

test('a parked camera can reverse a quality change without dropping the fine crown',async()=>{
  const restore=stubDom()
  try{
    const {FineCrowns,fineStrength,fineLeaves,unifiedLeaves,shootLeaves}=await loadVegetation()
    const crowns=new FineCrowns(),eye=new T.Vector3()
    const trees=[{matrix:new T.Matrix4(),color:new T.Color(),column:false}]
    for(const m of [fineLeaves,unifiedLeaves,shootLeaves])assert.equal(compileHook(m).uniforms.fineStrength,fineStrength)
    crowns.update(trees,eye,true)
    crowns.update(trees,eye,false,.2)
    assert.equal(fineStrength.value,.5)
    const mesh=crowns.group.children[0] as T.InstancedMesh
    assert.equal(mesh.count,1)
    crowns.update(trees,eye,true,.1)
    assert.equal(fineStrength.value,.75)
    crowns.update(trees,eye,false,.4)
    assert.equal(mesh.count,0)
    crowns.update(trees,eye,true)
    assert.equal(mesh.count,1)
  }finally{restore()}
})

test('a new distant block fades both silhouettes before pooling their material',async()=>{
  const restore=stubDom()
  try{
    const {CrownArrivals,unifiedLeaves}=await loadVegetation()
    const fades=new CrownArrivals(),group=new T.Group()
    const pair=new T.InstancedMesh(new T.PlaneGeometry(),unifiedLeaves,2)
    new T.Scene().add(group.add(pair))
    fades.start(group,true)
    assert.ok(fades.pending)
    const shader=compileHook(pair.material)
    assert.match(shader.vertexShader,/coverage\*=leafArrival/)
    fades.update(.275)
    assert.equal(shader.uniforms.leafArrival.value,.5)
    fades.update(1)
    assert.equal(fades.pending,false)
    assert.equal(pair.material,unifiedLeaves)
  }finally{restore()}
})

test('winter shrub fans keep their anchor, material and leading silhouette across distances',async()=>{
  const restore=stubDom()
  try{
    const {winterBrush,Batch}=await loadVegetation()
    const fans=(count:number)=>{
      const b=new Batch()
      winterBrush(b,10,3,7,4,2,1,count)
      const group=b.finish(false)
      assert.equal(group.children.length,1)
      const mesh=group.children[0] as T.InstancedMesh
      assert.equal(mesh.count,count)
      const m=new T.Matrix4()
      mesh.getMatrixAt(0,m)
      const foot=new T.Vector3(0,-.5,0).applyMatrix4(m)
      assert.ok(foot.distanceTo(new T.Vector3(10,2.94,7))<1e-5)
      return {material:mesh.material,m}
    }
    const distant=fans(1)
    for(const n of [2,3]){
      const near=fans(n)
      assert.equal(near.material,distant.material)
      assert.ok(near.m.equals(distant.m))
    }
  }finally{restore()}
})
