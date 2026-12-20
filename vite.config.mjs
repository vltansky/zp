import {createHash} from 'node:crypto'
import {openingCity} from './openingCity.mjs'
import {gzipSync} from 'node:zlib'
import {basename} from 'node:path'
import {changelog} from './changelog.mjs'
import { readFileSync } from 'node:fs'
import {cityPayload} from './cityPayload.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

let maps
export default {
  base: '/zp/',
  assetsInclude: ['**/*.glb'],
  plugins: [changelog, {
    // Binary models may be served without HTTP compression. Keep the gzip
    // envelope inside a binary asset so the loader owns decompression.
    name: 'packed-models',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('.glb')) return
      const source = gzipSync(readFileSync(id))
      const ref = this.emitFile({type:'asset', name:basename(id)+'.bin', source})
      return 'export default import.meta.ROLLUP_FILE_URL_' + ref
    }
  }, {
    name: 'city-survey',
    buildStart() {
      if (this.meta.watchMode) return
      const city=Buffer.from(cityPayload(),'base64')
      const emit=(name,source)=>{
        const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
        const fileName='assets/'+name+'-'+hash+'.bin'
        this.emitFile({type:'asset',fileName,source})
        return '/zp/'+fileName
      }
      maps={full:emit('city',city),opening:emit('opening',openingCity(city))}
    },
    transformIndexHtml(html) {
      if(!maps)return html.replace('CITYDATA',cityPayload())
      return html.replace('id="data">CITYDATA','id="data" data-full="'+maps.full+'" data-opening="'+maps.opening+'">')
    },
    generateBundle() {
      const source = ['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt', 'node_modules/three/LICENSE', 'assets/lada2107-CREDITS.txt', 'assets/sam-pedestrian-CREDITS.txt', 'assets/zaporizhzhia-arms-CREDITS.txt', 'src/meshopt/LICENSE.md'].map(read).join('\n')
      this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
    }
  }]
}
