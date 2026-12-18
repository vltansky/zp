import {changelog} from './changelog.mjs'
import { readFileSync } from 'node:fs'
import {cityPayload} from './cityPayload.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

export default {
  base: '/zp/',
  assetsInclude: ['**/*.glb'],
  plugins: [changelog, {
    name: 'city-survey',
    // Keep the same compressed data contract as the offline build. The
    // renderer reads this before creating the world or the first frame.
    transformIndexHtml(html) {
      const data = cityPayload()
      return html.replace('CITYDATA', data)
    },
    generateBundle() {
      const source = ['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt', 'node_modules/three/LICENSE', 'assets/lada2107-CREDITS.txt', 'assets/sam-pedestrian-CREDITS.txt', 'src/meshopt/LICENSE.md'].map(read).join('\n')
      this.emitFile({ type: 'asset', fileName: 'credits.txt', source })
    }
  }]
}
