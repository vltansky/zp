import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

export default {
  base: '/zp/',
  assetsInclude: ['**/*.glb'],
  plugins: [{
    name: 'city-survey',
    // Keep the same compressed data contract as the offline build. The
    // renderer reads this before creating the world or the first frame.
    transformIndexHtml(html) {
      const data = gzipSync(read('./data/city.json'), { level: 9 })
      return html.replace('CITYDATA', data.toString('base64'))
    },
    generateBundle() {
      const source = ['assets/streets-gl-LICENSE.txt', 'node_modules/three/LICENSE', 'assets/lada2107-CREDITS.txt'].map(read).join('\n')
      this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
    }
  }]
}
