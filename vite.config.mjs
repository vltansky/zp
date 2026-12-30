import {districtPayload} from './districtPayload.mjs'
import {mobileModel} from './mobileModels.mjs'
import {previewScript} from './aerialPreview.mjs'
import {createHash} from 'node:crypto'
import {openingCity,sharedDistricts} from './openingCity.mjs'
import {gzipSync} from 'node:zlib'
import sharp from 'sharp'
import {basename} from 'node:path'
import {changelog} from './changelog.mjs'
import { readFileSync } from 'node:fs'
import {indexedPayload} from './indexedPayload.mjs'
import {storePayload} from './payloadCache.mjs'
import {assetCache} from './assetCache.mjs'
import {shaderComments} from './shaderComments.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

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
const colourWebp=/\.webp$/
const dataWebp=/\/(?:horizon|farRelief|\w*Marks|\w*_[nr])\.webp$/

function compactImage(image,quality=78){
  return image.resize({width:512,height:512,fit:'inside',withoutEnlargement:true})
    .webp({quality,alphaQuality:100,smartSubsample:true})
}

const texturePlugin=gameix=>({
  name:'street-textures',
  apply:'build',
  enforce:'pre',
  async load(id){
    // These scans are scaled to 512 or smaller at upload on phones.
    // Keep the desktop bytes unchanged and avoid decoding oversized sources.
    if(mobileScan.test(id)){
      const {source,small}=await encode(id,async()=>{
        const source=readFileSync(id)
        const small=gameix?await compactImage(sharp(source),86).toBuffer():await sharp(source).resize({width:512,height:512,fit:'inside'}).webp({quality:95,smartSubsample:true}).toBuffer()
        return {source,small}
      })
      if(gameix){
        const ref=this.emitFile({type:'asset',name:basename(id),source:small.length<source.length?small:source})
        return 'export default import.meta.ROLLUP_FILE_URL_'+ref
      }
      const original=this.emitFile({type:'asset',name:basename(id),source})
      const phone=this.emitFile({type:'asset',name:basename(id,'.webp')+'.mobile.webp',source:small})
      return `import {device} from '/src/deviceProfile.ts'
        export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
    }
    // Baked masonry relief/roughness maps stay lossless on disk for qa/facadeBake.mjs
    // parity checks, but ship as lossy WebP (512 px desktop, 256 px mobile).
    if(masonryMap.test(id)){
      const {source,small}=await encode(id,async()=>{
        const quality=id.endsWith('_n.webp')?94:90
        const source=await sharp(id).webp({quality,smartSubsample:true}).toBuffer()
        const small=await sharp(id).resize({width:256,height:256,fit:'inside'}).webp({quality:92,smartSubsample:true}).toBuffer()
        return {source,small}
      })
      if(gameix){
        const ref=this.emitFile({type:'asset',name:basename(id),source:small})
        return 'export default import.meta.ROLLUP_FILE_URL_'+ref
      }
      const original=this.emitFile({type:'asset',name:basename(id),source})
      const phone=this.emitFile({type:'asset',name:basename(id,'.webp')+'.mobile.webp',source:small})
      return `import {device} from '/src/deviceProfile.ts'
        export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
    }
    // Share one colour texture across devices in Gameix. The horizon, relief
    // and packed normal/data channels keep their original samples.
    if(gameix&&colourWebp.test(id)&&!dataWebp.test(id)){
      const source=await encode(id,async()=>{
        const original=readFileSync(id)
        const small=await compactImage(sharp(original)).toBuffer()
        return small.length<original.length?small:original
      })
      const ref=this.emitFile({type:'asset',name:basename(id),source})
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref
    }
    if(/\/wood_table_001_diff_1k\.jpg$/.test(id)){
      const {source,small}=await encode(id,async()=>{
        const source=await sharp(id).webp({quality:90,smartSubsample:true}).toBuffer()
        const small=await sharp(id).resize({width:512,height:512,fit:'inside'}).webp({quality:92,smartSubsample:true}).toBuffer()
        return {source,small}
      })
      const original=this.emitFile({type:'asset',name:basename(id,'.jpg')+'.webp',source})
      const phone=this.emitFile({type:'asset',name:basename(id,'.jpg')+'.mobile.webp',source:small})
      return `import {device} from '/src/deviceProfile.ts'
        export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
    }
    if(/\/satellite\.jpg$/.test(id)){
      const source=await encode(id,()=>sharp(id).webp({quality:90,smartSubsample:true}).toBuffer())
      const ref=this.emitFile({type:'asset',name:basename(id,'.jpg')+'.webp',source})
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref
    }
    if(!/_(diffuse|normal)\.png$/.test(id))return
    const source=await encode(id,()=>gameix&&id.endsWith('_diffuse.png')
      ?compactImage(sharp(id)).toBuffer()
      :sharp(id).webp({quality:id.endsWith('_normal.png')?94:90,alphaQuality:100,smartSubsample:true}).toBuffer())
    const ref=this.emitFile({type:'asset',name:basename(id,'.png')+'.webp',source})
    return 'export default import.meta.ROLLUP_FILE_URL_'+ref
  }
})

export default ({mode})=>{
  const gameix=mode==='gameix'
  const base=gameix?'/':'/zp/'
  const partnerOrigin=gameix?process.env.ZP_GAMEIX_ORIGIN:undefined
  if(partnerOrigin){
    const url=new URL(partnerOrigin)
    if(url.protocol!=='https:'||url.origin!==partnerOrigin)throw Error('ZP_GAMEIX_ORIGIN must be an exact HTTPS origin')
  }
  const streetTextures=texturePlugin(gameix)
  const workerTextures={
    ...streetTextures,
    name:'worker-textures',
    // Rollup's default IIFE resolveFileUrl uses document.currentScript, which
    // throws ReferenceError in Web Workers and forces synchronous main-thread fallback.
    resolveFileUrl({fileName}){return JSON.stringify(base+fileName)}
  }

  let maps
  return {
    base,
    ...(gameix&&{publicDir:false,build:{outDir:'dist-gameix',sourcemap:false}}),
    assetsInclude: ['**/*.glb','**/*.hdr'],
    worker: { plugins: () => [workerTextures, shaderComments] },
    plugins: [...(gameix?[]:[changelog]), assetCache, shaderComments, streetTextures, {
      // Binary models may be served without HTTP compression. Keep the gzip
      // envelope inside a binary asset so the loader owns decompression.
      name: 'packed-models',
      apply: 'build',
      enforce: 'pre',
      async load(id) {
        if (!id.endsWith('.glb')) return
        const source = gzipSync(readFileSync(id))
        const variant=await mobileModel(id)
        const packed=variant&&gzipSync(variant)
        // Gameix's upload budget allows one model per vehicle or character.
        const smaller=packed&&packed.length<source.length
        const ref=this.emitFile({type:'asset',name:basename(id)+'.bin',source:gameix&&smaller?packed:source})
        if(gameix||!smaller)return 'export default import.meta.ROLLUP_FILE_URL_' + ref
        const mobile=this.emitFile({type:'asset',name:basename(id,'.glb')+'.mobile.glb.bin',source:packed})
        return `import {modelUrl} from '/src/mobileModelUrl.ts'
          export default modelUrl(import.meta.ROLLUP_FILE_URL_${ref},import.meta.ROLLUP_FILE_URL_${mobile})`
      }
    }, {
      name: 'city-survey',
      async buildStart() {
        if (this.meta.watchMode) return
        let world
        const payload=indexedPayload(undefined,w=>{world=w})
        // The published build always computes the map. The standalone file built next reuses it.
        await storePayload(payload)
        const city=Buffer.from(payload,'base64')
        const emit=(name,source,extension='bin')=>{
          const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
          const fileName='assets/'+name+'-'+hash+'.'+extension
          this.emitFile({type:'asset',fileName,source})
          return base+fileName
        }
        // On Gameix, landmark links load the full survey instead of duplicating
        // parts of the city in a second set of mobile startup packs.
        const links=gameix?[]:Array.from(sharedDistricts(city),([id,bytes])=>[id,emit('walk-'+id,bytes)])
        const cover=emit('cover',gzipSync(readFileSync(new URL('./data/green-2016.bin',import.meta.url)),{level:9}))
        maps={cover,links:JSON.stringify(links),full:emit('city',districtPayload(city,emit,world)),opening:emit('opening',openingCity(city,emit))}
      },
      transformIndexHtml(html) {
        const data=maps?'':indexedPayload()
        if(partnerOrigin)html=html.replace('<meta name="zp-relay"',`<meta data-origin="${partnerOrigin}" name="zp-relay"`)
        html=html.replace('<!--ARRIVAL-->',()=>'<script>'+previewScript().replaceAll('</script','<\\/script')+'</script>')
        if(!maps)return html.replace('CITYDATA',()=>data)
        return html.replace('id="data">CITYDATA','id="data" data-links=\''+maps.links+'\' data-base="'+base+'" data-cover="'+maps.cover+'" data-full="'+maps.full+'" data-opening="'+maps.opening+'">')
      },
      generateBundle() {
        // Copy only the public file the game references into the upload.
        if(gameix)this.emitFile({type:'asset',fileName:'manifest.webmanifest',source:read('./public/manifest.webmanifest')})
        const source = ['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','assets/audio-CREDITS.txt', 'node_modules/three/LICENSE', 'assets/lada2107-CREDITS.txt', 'assets/sam-pedestrian-CREDITS.txt', 'assets/people-CREDITS.txt', 'assets/zaporizhzhia-arms-CREDITS.txt', 'src/meshopt/LICENSE.md', 'src/portal/LICENSE.txt'].map(read).join('\n')
        this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
        // Other towns show this view in their portals, so the address is fixed.
        this.emitFile({ type: 'asset', fileName: 'portal.jpg', source: readFileSync(new URL('./assets/portals/portal.jpg', import.meta.url)) })
      }
    }]
  }
}
