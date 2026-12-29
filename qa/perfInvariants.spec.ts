import assert from 'node:assert/strict'
import {globSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import {indexedPayload} from '../indexedPayload.mjs'
import {cityPayload} from './sharedPayload.ts'
import {World} from '../src/geography.ts'

const root=resolve(import.meta.dirname,'..')
const srcFiles=globSync('src/**/*.ts',{cwd:root}).sort()
const read=(rel:string)=>readFileSync(resolve(root,rel),'utf8')

// Existing files with onBeforeCompile but no customProgramCacheKey.
// This list may only shrink as hooks gain deterministic cache keys.
const legacyUnkeyedObc=new Set([
  'src/barriers.ts',
  'src/bondShader.ts',
  'src/bounceLight.ts',
  'src/bridgeMaterials.ts',
  'src/cabin.ts',
  'src/cafeFurniture.ts',
  'src/carTrim.ts',
  'src/claddingShader.ts',
  'src/clockHands.ts',
  'src/detailPlay.ts',
  'src/docks.ts',
  'src/flowerbeds.ts',
  'src/football.ts',
  'src/furnitureCull.ts',
  'src/ironwork.ts',
  'src/lampGrid.ts',
  'src/lawns.ts',
  'src/masonry.ts',
  'src/openingVehicle.ts',
  'src/pintaBasin.ts',
  'src/poliakBridge.ts',
  'src/rendering.ts',
  'src/shelter.ts',
  'src/skyLighting.ts',
  'src/tavernFurniture.ts',
  'src/tramStreet.ts',
  'src/transit.ts',
  'src/vaultShelter.ts',
  'src/wheelBlur.ts',
])

test('every texture anisotropy assignment in src/ respects device.anisotropy',()=>{
  const bad:string[]=[]
  for(const file of srcFiles){
    if(file==='src/deviceProfile.ts')continue
    const text=read(file)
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
  for(const file of srcFiles)for(const line of read(file).split('\n')){
    if(!/(Dynamic|Stream)DrawUsage/.test(line))continue
    for(const [,type,size] of line.matchAll(/new (\w+)Array\(.*?\),(\d+)/g)){
      seen++
      if(bytes[type]&&bytes[type]*+size%4)bad.push(`${file}: ${line.trim()}`)
    }
  }
  assert.ok(seen>15)
  assert.deepEqual(bad,[],'pad itemSize: Mac drivers convert other steps again after every change')
})

test('no new src/ file adds onBeforeCompile without customProgramCacheKey',()=>{
  const newlyUnkeyed:string[]=[]
  for(const file of srcFiles){
    const text=read(file)
    if(text.includes('onBeforeCompile')&&!text.includes('customProgramCacheKey')&&!legacyUnkeyedObc.has(file)){
      newlyUnkeyed.push(file)
    }
  }
  assert.deepEqual(newlyUnkeyed,[],'add deterministic customProgramCacheKey alongside onBeforeCompile')
})

test('textureCache hashes long URLs so standalone base64 data URIs are not pinned as Map keys',()=>{
  const source=read('src/textureCache.ts')
  assert.match(source,/url\.length\s*<=\s*\d+/, 'short URL fast-path expected')
  assert.doesNotMatch(source,/cache\.set\(\s*url\b/,'must not key Map directly on raw data: URI')
})

test('baked World.build clears dead one-shot city fields without mutating caller input',()=>{
  const raw=JSON.parse(gunzipSync(Buffer.from(indexedPayload(cityPayload()),'base64')).toString())
  const originalPages=raw.river.pages.length
  const originalCorners=raw.surveyIndex.geometry.corners.length
  assert.ok(originalPages>100&&originalCorners>1000)

  const world=new World(raw)
  assert.equal(world.city.scenery,undefined)
  assert.equal(world.city.signals,undefined)
  assert.equal(world.city.lots,undefined)
  assert.deepEqual(world.city.river?.pages,[])
  assert.deepEqual(world.city.river?.stone,[])
  assert.deepEqual(world.city.river?.levels,raw.river.levels)
  assert.deepEqual(world.city.surveyIndex?.geometry?.corners,[])
  assert.deepEqual(world.city.surveyIndex?.geometry?.doors,[])
  assert.deepEqual(world.city.surveyIndex?.geometry?.parked,[])
  assert.deepEqual(world.city.surveyIndex?.geometry?.gardens,[])

  // Caller input must remain intact for tests or rebuilds.
  assert.equal(raw.river.pages.length,originalPages)
  assert.equal(raw.surveyIndex.geometry.corners.length,originalCorners)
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
  'src/kombat.ts',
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
  const extra=srcFiles.filter(f=>!allowedSyncGl.has(f)&&/\b(?:gl|ctx)\.(?:finish|readPixels|getParameter)\s*\(/.test(read(f)))
  assert.deepEqual(extra,[],'avoid synchronous WebGL pipeline stalls (finish/readPixels/getParameter)')
})

test('shaders take the size of a view without its sign, so a cube camera gets no broken pixels',()=>{
  const signed:string[]=[]
  for(const rel of srcFiles){
    const text=read(rel)
    for(const m of text.matchAll(/(.{0,4})projectionMatrix\[([01])\]\[\2\]/g))if(!m[1].endsWith('abs('))signed.push(rel)
  }
  assert.deepEqual(signed,[],'reflection cameras have a negative field of view: pow() of a negative scale is NaN, and the glow turns it into black blocks')
})
