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
import {assetCache} from './assetCache.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

let maps
export default {
  base: '/zp/',
  assetsInclude: ['**/*.glb','**/*.hdr'],
  plugins: [changelog, assetCache, {
    // Keep the original texture dimensions and alpha masks. Normal maps
    // use a higher quality setting to preserve fine surface relief.
    name:'street-textures',
    apply:'build',
    enforce:'pre',
    async load(id){
      // These scans are scaled to 512 or smaller at upload on phones.
      // Keep the desktop bytes unchanged and avoid decoding oversized sources.
      if(/\/(worn_asphalt|cracked_concrete|park_dirt|leafy_grass|rock_face|sand_01|grey_plaster_02|bark_willow|sky)\.webp$/.test(id)){
        const source=readFileSync(id)
        const small=await sharp(source).resize({width:512,height:512,fit:'inside'}).webp({quality:95,smartSubsample:true}).toBuffer()
        const original=this.emitFile({type:'asset',name:basename(id),source})
        const phone=this.emitFile({type:'asset',name:basename(id,'.webp')+'.mobile.webp',source:small})
        return `import {device} from '/src/deviceProfile.ts'
          export default device.mobile?import.meta.ROLLUP_FILE_URL_${phone}:import.meta.ROLLUP_FILE_URL_${original}`
      }
      if(!/_(diffuse|normal)\.png$/.test(id))return
      const source=await sharp(id).webp({quality:id.endsWith('_normal.png')?94:90,alphaQuality:100,smartSubsample:true}).toBuffer()
      const ref=this.emitFile({type:'asset',name:basename(id,'.png')+'.webp',source})
      return 'export default import.meta.ROLLUP_FILE_URL_'+ref
    }
  }, {
    // Binary models may be served without HTTP compression. Keep the gzip
    // envelope inside a binary asset so the loader owns decompression.
    name: 'packed-models',
    apply: 'build',
    enforce: 'pre',
    async load(id) {
      if (!id.endsWith('.glb')) return
      const source = gzipSync(readFileSync(id))
      const ref = this.emitFile({type:'asset', name:basename(id)+'.bin', source})
      const variant=await mobileModel(id)
      if(!variant)return 'export default import.meta.ROLLUP_FILE_URL_' + ref
      const mobile=this.emitFile({type:'asset',name:basename(id,'.glb')+'.mobile.glb.bin',source:gzipSync(variant)})
      return `import {modelUrl} from '/src/mobileModelUrl.ts'
        export default modelUrl(import.meta.ROLLUP_FILE_URL_${ref},import.meta.ROLLUP_FILE_URL_${mobile})`
    }
  }, {
    name: 'city-survey',
    buildStart() {
      if (this.meta.watchMode) return
      let world
      const payload=indexedPayload(undefined,w=>{world=w}),city=Buffer.from(payload,'base64')
      const emit=(name,source,extension='bin')=>{
        const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
        const fileName='assets/'+name+'-'+hash+'.'+extension
        this.emitFile({type:'asset',fileName,source})
        return '/zp/'+fileName
      }
      const links=Array.from(sharedDistricts(city),([id,bytes])=>[id,emit('walk-'+id,bytes)])
      const cover=emit('cover',gzipSync(readFileSync(new URL('./data/green-2016.bin',import.meta.url)),{level:9}))
      maps={cover,links:JSON.stringify(links),full:emit('city',districtPayload(city,emit,world)),opening:emit('opening',openingCity(city,emit))}
    },
    transformIndexHtml(html) {
      const data=maps?'':indexedPayload()
      html=html.replace('<!--ARRIVAL-->',()=>'<script>'+previewScript().replaceAll('</script','<\\/script')+'</script>')
      if(!maps)return html.replace('CITYDATA',()=>data)
      return html.replace('id="data">CITYDATA','id="data" data-links=\''+maps.links+'\' data-cover="'+maps.cover+'" data-full="'+maps.full+'" data-opening="'+maps.opening+'">')
    },
    generateBundle() {
      const source = ['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','assets/audio-CREDITS.txt', 'node_modules/three/LICENSE', 'assets/lada2107-CREDITS.txt', 'assets/sam-pedestrian-CREDITS.txt', 'assets/zaporizhzhia-arms-CREDITS.txt', 'src/meshopt/LICENSE.md'].map(read).join('\n')
      this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
    }
  }]
}
