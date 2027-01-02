import {mapChanges} from './changelog.mjs'
import {previewScript} from './aerialPreview.mjs'
import {build} from 'esbuild'
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {indexedPayload} from './indexedPayload.mjs'
import {cachedPayload} from './payloadCache.mjs'
import {browserTarget} from './browserTarget.mjs'
import {inlineWorker} from './inlineWorker.mjs'
import {banner} from './ownership.mjs'
import {readGameCss} from './qa/readCss.mjs'
const read=path=>readFile(path,'utf8')
// ZP_PROFILE=1 keeps readable names for qa/perf.mjs --profile in a separate file.
const profile=process.env.ZP_PROFILE==='1'
// The single file holds one map, so it needs neither the other towns' landmarks nor their worker.
const homeOnly={name:'home-only',setup(builder){
  builder.onResolve({filter:/townGroundWorker\.ts\?worker$|places\/towns\/load\.ts$/},({path})=>({path,namespace:'home-only'}))
  builder.onLoad({filter:/.*/,namespace:'home-only'},()=>({contents:'export default undefined\nexport const loadTown=undefined'}))
}}
const result=await build({define:{OFFLINE_MAP_CHANGES:JSON.stringify(mapChanges().map(({photo,...entry})=>entry))},plugins:[homeOnly,inlineWorker],entryPoints:['src/standalone.ts'],format:'iife',bundle:true,minify:!profile,write:false,target:browserTarget,loader:{'.jpg':'dataurl','.webp':'dataurl','.png':'dataurl','.glb':'dataurl','.mp3':'dataurl','.hdr':'dataurl'},legalComments:'inline',banner:{js:banner}})
const data=await cachedPayload(indexedPayload)
let styles=await readGameCss('src/game.css')
for(const file of ['april-menu.webp',...['','-winter','-portrait','-winter-portrait'].flatMap(set=>['','-1','-2','-3','-4'].map(n=>'arrival'+set+n+'.webp'))]){
  const image=await readFile('assets/'+file,'base64')
  styles=styles.replaceAll('../assets/'+file,'data:image/webp;base64,'+image)
}
const license=await Promise.all(['NOTICE','LICENSE','assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','assets/audio-CREDITS.txt','node_modules/three/LICENSE', 'node_modules/fflate/LICENSE', 'assets/garage-CREDITS.txt','assets/lada2107-CREDITS.txt','assets/sam-pedestrian-CREDITS.txt', 'assets/people-CREDITS.txt','assets/zaporizhzhia-arms-CREDITS.txt'].map(read))
// The single file has no asset folder beside it, so the icons travel as data URIs.
const icon='data:image/svg+xml;base64,'+await readFile('assets/zaporizhzhia-arms.svg','base64')
const touchIcon='data:image/png;base64,'+await readFile('assets/zaporizhzhia-arms-180.png','base64')
// A downloaded HTML file has no hosted launch URL or adjacent manifest.
const page=(await read('index.html')).replace('<link rel="manifest" href="%BASE_URL%manifest.webmanifest">','')
const html=page.replace('./assets/zaporizhzhia-arms.svg',()=>icon).replace('./assets/zaporizhzhia-arms-180.png',()=>touchIcon).replace('<link rel="stylesheet" href="./src/game.css">',()=>'<style>'+styles+'</style>').replace('<!--ARRIVAL-->',()=>'<script>'+previewScript().replaceAll('</script','<\\/script')+'</script>').replace('CITYDATA',()=>data).replace('<script type="module" src="./src/launch.ts"></script>',()=>'<script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
await mkdir('dist',{recursive:true})
// Write beside the target and rename: QA runs in parallel sessions read this
// file while another rebuilds it, and a partial 65 MB file fails to parse.
const out=profile?'dist/Zaporizhzhia-profile.html':'dist/Zaporizhzhia.html'
await writeFile(out+'.'+process.pid+'.tmp',html+'\n<!-- '+license.join('\n')+' -->')
await rename(out+'.'+process.pid+'.tmp',out)
console.log('Standalone game built · '+(html.length/1e6).toFixed(1)+' MB')
