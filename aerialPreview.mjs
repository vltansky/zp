// The loading picture's inline script. qa/arrivalPosters.mjs draws the pictures.
import {readFileSync} from 'node:fs'
import {transformSync} from 'esbuild'
import {arrivalFraming} from './src/arrivalFraming.ts'
import {defaultSeason} from './src/season.ts'

export function previewScript(){
  const source=readFileSync(new URL('./src/previewClient.js',import.meta.url),'utf8')
  const layouts=readFileSync(new URL('./assets/arrival-layout.json',import.meta.url),'utf8')
  return transformSync(source+'\ndress('+JSON.stringify(defaultSeason)+');speak();launch('+JSON.stringify(arrivalFraming)+','+layouts+')',{minify:true,format:'iife',target:'es2020'}).code
}
