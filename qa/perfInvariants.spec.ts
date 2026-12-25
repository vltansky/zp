import assert from 'node:assert/strict'
import {globSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import {indexedPayload} from '../indexedPayload.mjs'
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
  'src/outcrops.ts',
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
  const raw=JSON.parse(gunzipSync(Buffer.from(indexedPayload(),'base64')).toString())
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
