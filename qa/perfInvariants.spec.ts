import assert from 'node:assert/strict'
import {globSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {test} from 'node:test'
import * as T from 'three'
import {PageBatches} from '../src/pageBatches.ts'
import {SkylineBatches} from '../src/skylineBatches.ts'
import {subCells} from '../src/furnitureCull.ts'

const root=resolve(import.meta.dirname,'..')
const srcFiles=globSync('src/**/*.ts',{cwd:root}).sort()
const sourceCache=new Map<string,string>()
const read=(rel:string)=>{
  let text=sourceCache.get(rel)
  if(text===undefined){text=readFileSync(resolve(root,rel),'utf8');sourceCache.set(rel,text)}
  return text
}

// All material onBeforeCompile assignments in src/ must set a deterministic
// customProgramCacheKey. Kept as an empty set so regressions fail immediately.
// doorFinish wraps materials that reflectCars has already given separate keys.
const inheritedKeys=new Set(['src/carFinish.ts m'])

test('every texture anisotropy assignment in src/ respects device.anisotropy',()=>{
  const bad:string[]=[]
  for(const file of srcFiles){
    if(file==='src/deviceProfile.ts')continue
    const text=read(file)
    if(!text.includes('.anisotropy'))continue
    for(const match of text.matchAll(/\.anisotropy\s*=\s*([^;\n}]+)/g)){
      const rhs=match[1].trim()
      if(!rhs.includes('device.anisotropy')&&rhs!=='1')bad.push(`${file}: ${rhs}`)
    }
  }
  assert.deepEqual(bad,[],'clamp texture anisotropy with Math.min(N, device.anisotropy)')
})

test('vertex data that changes while playing takes a multiple of 4 bytes',()=>{
  const bytes:Record<string,number>={Int8:1,Uint8:1,Uint8Clamped:1,Int16:2,Uint16:2},bad:string[]=[]
  let seen=0
  for(const file of srcFiles){
    const text=read(file)
    if(!text.includes('DrawUsage'))continue
    for(const line of text.split('\n')){
      if(!/(Dynamic|Stream)DrawUsage/.test(line))continue
      for(const [,type,size] of line.matchAll(/new (\w+)Array\(.*?\),(\d+)/g)){
        seen++
        if(bytes[type]&&bytes[type]*+size%4)bad.push(`${file}: ${line.trim()}`)
      }
    }
  }
  assert.ok(seen>15)
  assert.deepEqual(bad,[],'pad itemSize: Mac drivers convert other steps again after every change')
})

test('every onBeforeCompile has its own customProgramCacheKey',()=>{
  const unkeyed:string[]=[]
  let hooks=0
  for(const file of srcFiles){
    const text=read(file)
    if(!text.includes('onBeforeCompile'))continue
    const count=new Map<string,number>()
    const tally=(hook:string,by:number)=>{
      for(const [,name] of text.matchAll(new RegExp(`(\\w+)\\.${hook}\\s*=(?!=)`,'g')))count.set(name,(count.get(name)??0)+by)
    }
    tally('onBeforeCompile',1)
    for(const n of count.values())hooks+=n
    tally('customProgramCacheKey',-1)
    for(const [name,left] of count)if(left>0&&!inheritedKeys.has(`${file} ${name}`))unkeyed.push(`${file} ${name}`)
  }
  assert.ok(hooks>100)
  assert.deepEqual(unkeyed,[],'add a deterministic customProgramCacheKey for the same material')
})

test('textureCache hashes long URLs so standalone base64 data URIs are not pinned as Map keys',()=>{
  const source=read('src/textureCache.ts')
  assert.match(source,/url\.length\s*<=\s*\d+/, 'short URL fast-path expected')
  assert.doesNotMatch(source,/cache\.set\(\s*url\b/,'must not key Map directly on raw data: URI')
})

// Existing files allowed to construct their own TextureLoader (specialized
// loaders or textureCache itself). New static image loads must use
// sharedTexture / clonedTexture from src/textureCache.ts to prevent duplicate VRAM.
const allowedTextureLoaders=new Set([
  'src/complexions.ts',
  'src/hairCards.ts',
  'src/light.ts',
  'src/openingStreet.ts',
  'src/roomLight.ts',
  'src/textureCache.ts',
  'src/timberMap.ts',
])

test('no new src/ file instantiates TextureLoader directly instead of using textureCache.ts',()=>{
  const extra=srcFiles.filter(f=>!allowedTextureLoaders.has(f)&&/new\s+(?:T\.)?TextureLoader\b/.test(read(f)))
  assert.deepEqual(extra,[],'use sharedTexture/clonedTexture from src/textureCache.ts')
})

// Existing >512px CanvasTexture sites without inline device.textureSize scaling
// (shopAtlas uses displayScale from shopGlass.ts; others are legacy).
const legacyLargeCanvases=new Set([
  'src/arcades.ts',
  'src/labourAlley.ts',
  'src/shopAtlas.ts',
])

test('no new >512px CanvasTexture omits device.textureSize scaling',()=>{
  const bad:string[]=[]
  for(const file of srcFiles){
    if(legacyLargeCanvases.has(file))continue
    const text=read(file)
    if(!text.includes('CanvasTexture')||text.includes('device.textureSize')||text.includes('device.mobile'))continue
    for(const m of text.matchAll(/\.(?:width|height)\s*=\s*(\d+)/g)){
      if(Number(m[1])>512){bad.push(`${file}: ${m[0]}`);break}
    }
  }
  assert.deepEqual(bad,[],'scale procedural CanvasTextures >512px by Math.min(1, device.textureSize / maxDim)')
})

// Dynamic instance pools, sky/horizon domes, rain, and hidden-draw probes that
// legitimately manage their own culling. New static meshes must keep frustum culling on.
const allowedUnculled=new Set([
  'src/aerialCity.ts',
  'src/boatWake.ts',
  'src/boats.ts',
  'src/cigarette.ts',
  'src/cafeHands.ts',
  'src/craft.ts',
  'src/craftParts.ts',
  'src/crowd.ts',
  'src/crowdFar.ts',
  'src/crownDetail.ts',
  'src/distantWoods.ts',
  'src/driveLights.ts',
  'src/farCountry.ts',
  'src/farTraffic.ts',
  'src/footContact.ts',
  'src/hairCards.ts',
  'src/hiddenDraws.ts',
  'src/litter.ts',
  'src/mapTrees.ts',
  'src/movingCars.ts',
  'src/openingTraffic.ts',
  'src/openingWalkers.ts',
  'src/personalEffects.ts',
  'src/poolMirror.ts',
  'src/rain.ts',
  'src/riverHorizon.ts',
  'src/stormBolt.ts',
  'src/tyreTracks.ts',
  'src/wheelBlur.ts',
  'src/works/skyline.ts',
  // Falls round the camera wherever it looks, like the rain.
  'src/snowfall.ts',
])

test('no new src/ file disables frustum culling with frustumCulled = false',()=>{
  const extra=srcFiles.filter(f=>!allowedUnculled.has(f)&&/frustumCulled\s*=\s*false/.test(read(f)))
  assert.deepEqual(extra,[],'compute a tight boundingSphere instead of disabling frustumCulled')
})

// Legitimate one-time init/capability checks (never add per-frame sync GL stalls).
const allowedSyncGl=new Set([
  'src/aprilDrive.ts',
  'src/hiddenDraws.ts',
  'src/main.ts',
])

test('no new src/ file adds synchronous gl.finish/readPixels/getParameter calls',()=>{
  const extra=srcFiles.filter(f=>{
    if(allowedSyncGl.has(f))return false
    const text=read(f)
    // telemetry.spec.ts verifies the renderer probe is cached, including failures.
    const checked=f==='src/telemetry.ts'
      ?text.replace(/function gpu\(\)\{[\s\S]*?\n\}/,body=>body.replace(/\bgl\.getParameter\((?:info\.UNMASKED_RENDERER_WEBGL|gl\.RENDERER)\)/g,''))
      :text
    return /\b(?:gl|ctx)\.(?:finish|readPixels|getParameter)\s*\(/.test(checked)
  })
  assert.deepEqual(extra,[],'avoid synchronous WebGL pipeline stalls (finish/readPixels/getParameter)')
})

test('shaders take the size of a view without its sign, so a cube camera gets no broken pixels',()=>{
  const signed:string[]=[]
  for(const rel of srcFiles){
    const text=read(rel)
    if(!text.includes('projectionMatrix'))continue
    for(const m of text.matchAll(/(.{0,4})projectionMatrix\[([01])\]\[\2\]/g))if(!m[1].endsWith('abs('))signed.push(rel)
  }
  assert.deepEqual(signed,[],'reflection cameras have a negative field of view: pow() of a negative scale is NaN, and the glow turns it into black blocks')
})

test('PageBatches pools order-independent transparent decals, skips ordered blends, and coalesces removal upload ranges',()=>{
  const scene=new T.Scene(),batches=new PageBatches(scene)
  const quad=new T.PlaneGeometry()
  const ao=new T.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  const glow=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  const ordered=new T.MeshStandardMaterial({transparent:true,depthWrite:false})
  const makeMesh=(m:T.Material,n:number)=>{
    const im=new T.InstancedMesh(quad,m,n)
    const mat=new T.Matrix4(),col=new T.Color(0xffffff)
    for(let i=0;i<n;i++){im.setMatrixAt(i,mat.makeTranslation(i,0,0));im.setColorAt(i,col)}
    return im
  }
  const pages=[0,1,2].map(i=>{
    const g=new T.Group()
    const a=makeMesh(ao,6),l=makeMesh(glow,4),o=makeMesh(ordered,4)
    g.add(a,l,o)
    return {g,a,l,o,leave:batches.join(i,0,1,g)}
  })
  batches.flush()
  // ao and glow each collapse 3 pages into 1 pool; ordered transparent stays unpooled.
  assert.equal(scene.children.length,2)
  assert.equal(pages[0].a.visible,false)
  assert.equal(pages[0].l.visible,false)
  assert.equal(pages[0].o.visible,true)

  // Removing the first page shifts contiguous tail slots into [0..5] as one range, not 6.
  const aoPool=scene.children.find(c=>(c as T.InstancedMesh).material===ao) as T.InstancedMesh
  aoPool.instanceMatrix.clearUpdateRanges()
  aoPool.instanceColor!.clearUpdateRanges()
  pages[0].leave()
  assert.equal(aoPool.count,12)
  assert.equal(aoPool.instanceMatrix.updateRanges.length,1)
  assert.deepEqual(aoPool.instanceMatrix.updateRanges[0],{start:0,count:6*16})
  assert.equal(aoPool.instanceColor!.updateRanges.length,1)
  assert.deepEqual(aoPool.instanceColor!.updateRanges[0],{start:0,count:6*3})

  pages[1].leave();pages[2].leave()
  assert.equal(scene.children.length,0)
})

test('subCells folds tiny boundary stragglers into nearest kept sub-cell without dropping stamps',()=>{
  const geo=new T.BoxGeometry() // 12 triangles per stamp
  const stamps:[T.Matrix4,T.Color][]=[],col=new T.Color(0xffffff)
  const add=(x:number,z:number,n:number)=>{
    for(let i=0;i<n;i++)stamps.push([new T.Matrix4().makeTranslation(x,0,z),col])
  }
  add(10,10,600)   // 7200 tris (kept)
  add(74,10,600)   // 7200 tris (kept)
  add(-1,10,2)     // 24 tris straggler -> folds into (0,0)
  add(130,10,3)    // 36 tris straggler -> folds into (1,0)
  const parts=subCells(geo,stamps)
  assert.equal(parts.length,2)
  assert.equal(parts.reduce((s,p)=>s+p.length,0),stamps.length)
  assert.deepEqual(parts.map(p=>p.length).sort((a,b)=>a-b),[602,603])
})

test('SkylineBatches freezes static BatchedMesh updateMatrixWorld',()=>{
  const scene=new T.Scene(),batches=new SkylineBatches(scene)
  const mat=new T.MeshStandardMaterial()
  const make=(i:number)=>{
    const g=new T.Group(),m=new T.Mesh(new T.PlaneGeometry().translate(i*128,0,0),mat)
    m.receiveShadow=true
    g.add(m)
    return batches.join(i,0,g)
  }
  const a=make(0),b=make(1)
  batches.flush()
  const batch=scene.children[0] as T.BatchedMesh
  assert.equal(batch.matrixAutoUpdate,false)
  assert.equal(batch.matrixWorldAutoUpdate,false)
  assert.notEqual(batch.updateMatrixWorld,T.Object3D.prototype.updateMatrixWorld)
  a();b()
})

test('PageBatches near mode (span=2, allowShadow) pools matching shadow casters and skips wire hooks',()=>{
  const scene=new T.Scene(),batches=new PageBatches(scene,2,true)
  const geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial()
  const make=(i:number)=>{
    const g=new T.Group()
    const caster=new T.InstancedMesh(geo,mat,3),wire=new T.InstancedMesh(geo,mat,3)
    caster.castShadow=caster.receiveShadow=true
    wire.castShadow=true
    wire.onBeforeShadow=()=>{}
    for(const m of [caster,wire]){
      for(let k=0;k<3;k++){m.setMatrixAt(k,new T.Matrix4());m.setColorAt(k,new T.Color(1,1,1))}
      m.computeBoundingSphere()
      g.add(m)
    }
    return {caster,wire,leave:batches.join(i,0,0,g)}
  }
  const p0=make(0),p1=make(1),p2=make(2)
  batches.flush()
  // Pages 0 and 1 share 2x2 cluster (0,0) -> 1 shadow-casting pool; page 2 is in cluster (1,0) and stays solo; wires stay unpooled.
  assert.equal(scene.children.length,1)
  const pool=scene.children[0] as T.InstancedMesh
  assert.equal(pool.castShadow,true)
  assert.equal(pool.receiveShadow,true)
  assert.equal(pool.count,6)
  assert.equal(p0.caster.visible,false)
  assert.equal(p1.caster.visible,false)
  assert.equal(p2.caster.visible,true)
  assert.equal(p0.wire.visible,true)
  assert.equal(p1.wire.visible,true)
  p0.leave();p1.leave();p2.leave()
  assert.equal(scene.children.length,0)
})

test('PageBatches near span=2 with mobile limit pools 1800-tri kerb/bark bins while default span=4 keeps dense bins split',()=>{
  const sceneNear=new T.Scene(),near=new PageBatches(sceneNear,2,true,1800)
  const sceneFar=new T.Scene(),far=new PageBatches(sceneFar,4,false)
  const geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial()
  const make=(n:number)=>{
    const g=new T.Group(),m=new T.InstancedMesh(geo,mat,n)
    for(let k=0;k<n;k++){m.setMatrixAt(k,new T.Matrix4());m.setColorAt(k,new T.Color(1,1,1))}
    m.computeBoundingSphere();g.add(m);return g
  }
  // 150 boxes = 1800 tris (> 600 far limit, <= 1800 mobile near limit)
  const n0=near.join(0,0,0,make(150)),n1=near.join(1,0,0,make(150))
  const f0=far.join(0,0,1,make(150)),f1=far.join(1,0,1,make(150))
  near.flush();far.flush()
  assert.equal(sceneNear.children.length,1,'near 2x2 pools 1800-tri bins')
  assert.equal(sceneFar.children.length,0,'distant 4x4 skips 1800-tri lod=1 bins')
  n0();n1();f0();f1()
})

test('buildLandmarkObstacles resolves lazy height callback only on bridge-deck capsules',async()=>{
  const {buildLandmarkObstacles}=await import('../src/landmark-collision.ts')
  const blocked=buildLandmarkObstacles({bounds:[-5000,-5000,5000,5000],buildings:[],roads:[],areas:[],items:[],water:[],piers:[],walks:[],barriers:[],lots:[],parks:[]} as never)
  let calls=0
  const lazy=()=>{calls++;return 100}
  // Away from Damba bridge: lazy height must never be invoked.
  assert.equal(blocked(0,0,0.5,lazy),false)
  assert.equal(calls,0)
})
