import {build} from 'esbuild'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {cityPayload} from './cityPayload.mjs'
const read=path=>readFile(path,'utf8')
const result=await build({entryPoints:['src/main.ts'],format:'iife',bundle:true,minify:true,write:false,target:'es2022',loader:{'.jpg':'dataurl','.webp':'dataurl','.png':'dataurl','.glb':'dataurl'},legalComments:'inline'})
const data=cityPayload()
const styles=await read('src/game.css')
const license=await Promise.all(['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','node_modules/three/LICENSE','assets/lada2107-CREDITS.txt','assets/sam-pedestrian-CREDITS.txt'].map(read))
const html=(await read('index.html')).replace('<link rel="stylesheet" href="./src/game.css">',()=>'<style>'+styles+'</style>').replace('CITYDATA',()=>data).replace('<script type="module" src="./src/main.ts"></script>',()=>'<script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
await mkdir('dist',{recursive:true})
await writeFile('dist/Zaporizhzhia.html',html+'\n<!-- '+license.join('\n')+' -->')
console.log('Standalone game built · '+(html.length/1e6).toFixed(1)+' MB')
