import {mobileModel} from './mobileModels.mjs'
import {previewScript} from './aerialPreview.mjs'
import {createHash} from 'node:crypto'
import {openingCity} from './openingCity.mjs'
import {gzipSync} from 'node:zlib'
import {basename} from 'node:path'
import {changelog} from './changelog.mjs'
import { readFileSync } from 'node:fs'
import {indexedPayload} from './indexedPayload.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

let maps,arrival
export default {
  base: '/zp/',
  assetsInclude: ['**/*.glb'],
  plugins: [changelog, {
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
      const payload=indexedPayload(),city=Buffer.from(payload,'base64')
      const emit=(name,source,extension='bin')=>{
        const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
        const fileName='assets/'+name+'-'+hash+'.'+extension
        this.emitFile({type:'asset',fileName,source})
        return '/zp/'+fileName
      }
      arrival=previewScript(payload,(name,source)=>emit(name,source,'webp'))
      maps={full:emit('city',city),opening:emit('opening',openingCity(city,emit))}
    },
    transformIndexHtml(html) {
      const data=maps?'':indexedPayload()
      html=html.replace('<!--ARRIVAL-->',()=>'<script>'+(arrival??previewScript(data)).replaceAll('</script','<\\/script')+'</script>')
      if(!maps)return html.replace('CITYDATA',()=>data)
      return html.replace('id="data">CITYDATA','id="data" data-full="'+maps.full+'" data-opening="'+maps.opening+'">')
    },
    generateBundle() {
      const source = ['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','assets/audio-CREDITS.txt', 'node_modules/three/LICENSE', 'assets/lada2107-CREDITS.txt', 'assets/sam-pedestrian-CREDITS.txt', 'assets/zaporizhzhia-arms-CREDITS.txt', 'src/meshopt/LICENSE.md'].map(read).join('\n')
      this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
    }
  }]
}
