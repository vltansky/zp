import {browserTarget} from './browserTarget.mjs'
import {wixAccount} from './account/viteAccount.mjs'
import {districtPayload} from './districtPayload.mjs'
import {compactModel,mobileModel} from './mobileModels.mjs'
import {dracoModel,numbered} from './dracoModels.mjs'
import {previewScript} from './aerialPreview.mjs'
import {createHash} from 'node:crypto'
import {openingCity,sharedDistricts} from './openingCity.mjs'
import {joinStreet} from './townMap.mjs'
import {gzipSync} from 'node:zlib'
import sharp from 'sharp'
import {basename} from 'node:path'
import {changelog} from './changelog.mjs'
import {accountPage} from './accountPage.mjs'
import {appLoginPage} from './appLoginPage.mjs'
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync, globSync, statSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import {indexedPayload} from './indexedPayload.mjs'
import {storePayload} from './payloadCache.mjs'
import {assetCache} from './assetCache.mjs'
import {stableChunks} from './stableChunks.mjs'
import {retainRelease} from './retainRelease.mjs'
import {faultMap} from './faultMap.mjs'
import {shaderComments} from './shaderComments.mjs'
import {banner} from './ownership.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const viteCacheDir = join(root, 'node_modules/.cache/zp-vite-assets')
const cityCacheDir = join(root, 'node_modules/.cache/zp-vite-city')

// Content-addressed disk cache for sharp WebP encodes and gzip/mobile GLB transforms.
async function cachedBuffer(tag, sourceBytes, make) {
  const hash = createHash('sha256').update(tag).update('\0').update(sourceBytes).digest('hex').slice(0, 32)
  const file = join(viteCacheDir, hash)
  if (existsSync(file)) return readFileSync(file)
  const out = await make()
  mkdirSync(viteCacheDir, { recursive: true })
  const tmp = file + '.' + process.pid + '.tmp'
  writeFileSync(tmp, out)
  renameSync(tmp, file)
  return out
}

async function citySurveyCacheKey() {
  const { metafile } = await esbuild({
    absWorkingDir: root,
    entryPoints: ['indexedPayload.mjs', 'districtPayload.mjs', 'openingCity.mjs'],
    bundle: true, write: false, outdir: 'dist/city-key', metafile: true, treeShaking: false,
    platform: 'node', format: 'esm', packages: 'external', logLevel: 'silent',
  })
  const hash = createHash('sha256').update(process.version + ' v2')
  for (const file of [...new Set([...Object.keys(metafile.inputs), ...globSync('data/**/*.{json,bin}', { cwd: root }), 'townMap.mjs', 'pnpm-lock.yaml'])].sort()) {
    hash.update('\0' + file + '\0').update(readFileSync(join(root, file)))
  }
  return hash.digest('hex').slice(0, 32)
}

const encoded=new Map()
const encode=(key,build)=>{
  let pending=encoded.get(key)
  if(!pending)encoded.set(key,pending=build())
  return pending
}

const mobileScan=/\/(worn_asphalt|cracked_concrete|park_dirt|leafy_grass|rock_face|sand_01|grey_plaster_02|red_plaster_weathered|bark_willow|sky|complexions|window_rooms)\.webp$/
const masonryMap=/\/masonry_(brick|plaster|stone)_[nr]\.webp$/

// Shared between the main bundle and Web Workers (e.g. groundWorker.ts) so
// worker builds emit the same WebP assets instead of raw PNG/JPEG duplicates.
// Keep desktop dimensions and alpha masks intact; normal maps use higher quality.
const streetTextures={
  name:'street-textures',
  apply:'build',
  enforce:'pre',
  async load(id){
    // These scans are scaled to 512 or smaller at upload on phones.
    // Keep the desktop bytes unchanged and avoid decoding oversized sources.
    if(mobileScan.test(id)){
      const {source,small}=await encode(id,async()=>{
        const source=readFileSync(id)
        const small=await cachedBuffer('mobile512-q95',source,()=>sharp(source).resize({width:512,height:512,fit:'inside'}).webp({quality:95,smartSubsample:true}).toBuffer())
        return {source,small}
      })
      const original=this.emitFile({type:'asset',name:basename(id),source})
      const phone=this.emitFile({type:'asset',name:basename(id,'.webp')+'.mobile.webp',source:small})
      return `import {device} from '/src/deviceProfile.ts'
        export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
    }
    // Baked masonry relief/roughness maps stay lossless on disk for qa/facadeBake.mjs
    // parity checks, but ship as lossy WebP (512 px desktop, 256 px mobile).
    if(masonryMap.test(id)){
      const {source,small}=await encode(id,async()=>{
        const raw=readFileSync(id)
        const quality=id.endsWith('_n.webp')?94:90
        const source=await cachedBuffer('masonry-q'+quality,raw,()=>sharp(raw).webp({quality,smartSubsample:true}).toBuffer())
        const small=await cachedBuffer('masonry-256-q92',raw,()=>sharp(raw).resize({width:256,height:256,fit:'inside'}).webp({quality:92,smartSubsample:true}).toBuffer())
        return {source,small}
      })
      const original=this.emitFile({type:'asset',name:basename(id),source})
      const phone=this.emitFile({type:'asset',name:basename(id,'.webp')+'.mobile.webp',source:small})
      return `import {device} from '/src/deviceProfile.ts'
        export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
    }
    if(/\/wood_table_001_diff_1k\.jpg$/.test(id)){
      const {source,small}=await encode(id,async()=>{
        const raw=readFileSync(id)
        const source=await cachedBuffer('wood-q90',raw,()=>sharp(raw).webp({quality:90,smartSubsample:true}).toBuffer())
        const small=await cachedBuffer('wood-512-q92',raw,()=>sharp(raw).resize({width:512,height:512,fit:'inside'}).webp({quality:92,smartSubsample:true}).toBuffer())
        return {source,small}
      })
      const original=this.emitFile({type:'asset',name:basename(id,'.jpg')+'.webp',source})
      const phone=this.emitFile({type:'asset',name:basename(id,'.jpg')+'.mobile.webp',source:small})
      return `import {device} from '/src/deviceProfile.ts'
        export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
    }
    if(/\/satellite\.jpg$/.test(id)){
      const source=await encode(id,()=>{const raw=readFileSync(id);return cachedBuffer('sat-q90',raw,()=>sharp(raw).webp({quality:90,smartSubsample:true}).toBuffer())})
      const ref=this.emitFile({type:'asset',name:basename(id,'.jpg')+'.webp',source})
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref
    }
    if(!/_(diffuse|normal)\.png$/.test(id))return
    const source=await encode(id,()=>{
      const raw=readFileSync(id),q=id.endsWith('_normal.png')?94:90
      return cachedBuffer('png-q'+q,raw,()=>sharp(raw).webp({quality:q,alphaQuality:100,smartSubsample:true}).toBuffer())
    })
    const ref=this.emitFile({type:'asset',name:basename(id,'.png')+'.webp',source})
    return 'export default import.meta.ROLLUP_FILE_URL_'+ref
  }
}

const workerTextures={
  ...streetTextures,
  name:'worker-textures',
  // Rollup's default IIFE resolveFileUrl uses document.currentScript, which
  // throws ReferenceError in Web Workers and forces synchronous main-thread fallback.
  resolveFileUrl({fileName}){return JSON.stringify('/zp/'+fileName)}
}

// Three names four decoders and the build would publish all of them, 1 MB. Keep the small one for glTF.
const gltfDecoder={
  name:'gltf-decoder',
  apply:'build',
  enforce:'pre',
  transform(code,id){
    if(!/DRACOLoader\.js$/.test(id))return
    const kept=code.replace(/new URL\( '\.\.\/libs\/draco\/draco_[^']+', import\.meta\.url \)\.toString\(\)/g,"''")
    if(kept===code)this.error('Three has changed how DRACOLoader names its decoders')
    return {code:kept,map:null}
  }
}

// The lobby's worker loads the same packed cars as the page.
const packedModels={
  // Binary models may be served without HTTP compression. Keep the gzip
  // envelope inside a binary asset so the loader owns decompression.
  name: 'packed-models',
  apply: 'build',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('.glb')) return
    const raw = readFileSync(id)
    const shrink = async bytes => {
      const compact = await compactModel(bytes)
      return gzipSync(numbered.has(basename(id)) ? compact : await dracoModel(compact))
    }
    const source = await cachedBuffer('glb-draco-gz-v1', raw, () => shrink(raw))
    const ref = this.emitFile({type:'asset', name:basename(id)+'.bin', source})
    const packed = await cachedBuffer('glb-mobile-draco-gz-v1', raw, async () => {
      const variant = await mobileModel(id)
      return variant ? shrink(variant) : Buffer.alloc(0)
    })
    if(!packed.length||packed.length>=source.length)return 'export default import.meta.ROLLUP_FILE_URL_' + ref
    const mobile=this.emitFile({type:'asset',name:basename(id,'.glb')+'.mobile.glb.bin',source:packed})
    return `import {modelUrl} from '/src/mobileModelUrl.ts'
      export default modelUrl(import.meta.ROLLUP_FILE_URL_${ref},import.meta.ROLLUP_FILE_URL_${mobile})`
  }
}

// The game's own code, which the page imports only after a gesture. A phone may
// download it earlier without running it, see preloadCity in src/launch.ts.
const gameCode={
  name:'game-code',
  apply:'build',
  transformIndexHtml:{order:'post',handler(html,{bundle}){
    const main=Object.values(bundle??{}).find(c=>c.type==='chunk'&&c.facadeModuleId?.endsWith('/src/main.ts'))
    if(!main)return html
    const files=new Set(),add=file=>{
      if(files.has(file)||bundle[file]?.isEntry)return
      files.add(file)
      for(const next of bundle[file]?.imports??[])add(next)
    }
    add(main.fileName)
    return html.replace('id="data" ','id="data" data-code="'+[...files].map(f=>'/zp/'+f).join(' ')+'" ')
  }}
}

// Other towns are whole maps of their own. The page loads one in place of the city.
const townSources = () => globSync('data/towns/*.json', { cwd: root }).sort()
  .map(file => [basename(file, '.json'), file]).filter(([id]) => id !== 'towns')
const readJson = file => JSON.parse(readFileSync(join(root, file), 'utf8'))
const townBytes = file => gzipSync(JSON.stringify(joinStreet(readJson(file), readJson(`data/towns/street/${basename(file)}`))), { level: 9 })
let maps
export default {
  base: '/zp/',
  // Keep the web and worker chunks on the same Safari floor as the standalone build.
  build: { target: browserTarget, reportCompressedSize: false, sourcemap: 'hidden', rolldownOptions: {output: {postBanner: banner}} },
  assetsInclude: ['**/*.glb','**/*.hdr'],
  worker: { rolldownOptions: {output: {postBanner: banner}}, plugins: () => [packedModels, gltfDecoder, workerTextures, shaderComments] },
  plugins: [faultMap(), stableChunks, gameCode, wixAccount(), changelog, accountPage(), appLoginPage(), assetCache, retainRelease, shaderComments, streetTextures, packedModels, gltfDecoder, {
    name: 'city-survey',
    async buildStart() {
      if (this.meta.watchMode) return
      const cacheKey = await citySurveyCacheKey()
      const cacheEntry = join(cityCacheDir, cacheKey)
      const manifestPath = join(cacheEntry, 'manifest.json')
      if (existsSync(manifestPath)) {
        const cached = JSON.parse(readFileSync(manifestPath, 'utf8'))
        for (const fileName of cached.files) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(join(cacheEntry, basename(fileName))) })
        }
        maps = cached.maps
        return
      }
      let world
      const payload=indexedPayload(undefined,w=>{world=w})
      // The published build always computes the map. The standalone file built next reuses it.
      await storePayload(payload)
      const city=Buffer.from(payload,'base64')
      const emitted=[]
      const emit=(name,source,extension='bin')=>{
        const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
        const fileName='assets/'+name+'-'+hash+'.'+extension
        this.emitFile({type:'asset',fileName,source})
        emitted.push([fileName,source])
        return '/zp/'+fileName
      }
      const links=Array.from(sharedDistricts(city),([id,bytes])=>[id,emit('walk-'+id,bytes)])
      const cover=emit('cover',gzipSync(readFileSync(new URL('./data/green-2016.bin',import.meta.url)),{level:9}))
      maps={cover,links:JSON.stringify(links),full:emit('city',districtPayload(city,emit,world)),opening:emit('opening',openingCity(city,emit)),
        towns:JSON.stringify(Object.fromEntries(townSources().map(([id,file])=>[id,emit('town-'+id,townBytes(file))])))}
      // Persist emitted city chunks under the content-addressed cache key.
      const tmpDir = cacheEntry + '.' + process.pid + '.tmp'
      mkdirSync(tmpDir, { recursive: true })
      for (const [fileName, source] of emitted) writeFileSync(join(tmpDir, basename(fileName)), source)
      writeFileSync(join(tmpDir, 'manifest.json'), JSON.stringify({ maps, files: emitted.map(([f]) => f) }))
      try { renameSync(tmpDir, cacheEntry) } catch { rmSync(tmpDir, { recursive: true, force: true }) }
      for (const old of globSync(join(cityCacheDir, '*')).filter(f => f !== cacheEntry).map(f => [f, statSync(f).mtimeMs]).sort((a, b) => b[1] - a[1]).slice(2)) {
        rmSync(old[0], { recursive: true, force: true })
      }
    },
    transformIndexHtml(html) {
      const data=maps?'':indexedPayload()
      html=html.replace('<!--ARRIVAL-->',()=>'<script>'+previewScript().replaceAll('</script','<\\/script')+'</script>')
      if(!maps){
        const towns=JSON.stringify(Object.fromEntries(townSources().map(([id])=>[id,'/zp/towns/'+id+'.bin'])))
        return html.replace('id="data">CITYDATA',()=>'id="data" data-towns=\''+towns+'\'>'+data)
      }
      return html.replace('id="data">CITYDATA','id="data" data-links=\''+maps.links+'\' data-towns=\''+maps.towns+'\' data-cover="'+maps.cover+'" data-full="'+maps.full+'" data-opening="'+maps.opening+'">')
    },
    generateBundle() {
      const source = ['NOTICE','LICENSE','assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','assets/audio-CREDITS.txt', 'node_modules/three/LICENSE', 'node_modules/fflate/LICENSE', 'assets/lada2107-CREDITS.txt', 'assets/sam-pedestrian-CREDITS.txt', 'assets/people-CREDITS.txt', 'assets/footballer-CREDITS.txt', 'assets/misto-ua-icon-CREDITS.txt', 'src/meshopt/LICENSE.md'].map(read).join('\n')
      this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
    }
  }, {
    name: 'town-maps',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const id = /^\/zp\/towns\/(\w+)\.bin$/.exec(req.url.split('?')[0])?.[1]
        const file = townSources().find(([name]) => name === id)?.[1]
        if (!file) return next()
        res.setHeader('content-type', 'application/octet-stream')
        res.end(townBytes(file))
      })
    }
  }, {
    name: 'security-page',
    // Vite dev otherwise sends the game SPA for this public directory.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url.split('?')[0] === '/zp/security/')
          req.url = req.url.replace('/zp/security/', '/zp/security/index.html')
        next()
      })
    }
  }]
}
