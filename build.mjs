import {previewScript} from './aerialPreview.mjs'
import {build} from 'esbuild'
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {indexedPayload} from './indexedPayload.mjs'
import {browserTarget} from './browserTarget.mjs'
const read=path=>readFile(path,'utf8')
// ZP_PROFILE=1 keeps readable names for qa/perf.mjs --profile in a separate file.
const profile=process.env.ZP_PROFILE==='1'
// Embed all workers for file://, including the web build’s separate terrain script.
const inlineWorker={name:'inline-worker',setup(builder){
  builder.onResolve({filter:/\?worker(?:&inline)?$/},({path,resolveDir})=>({path:join(resolveDir,path.replace(/\?worker(?:&inline)?$/,'')),namespace:'worker'}))
  builder.onLoad({filter:/.*/,namespace:'worker'},async({path})=>{
    const worker=await build({entryPoints:[path],loader:{'.webp':'empty','.png':'empty','.jpg':'empty'},bundle:true,minify:true,write:false,target:browserTarget})
    return {contents:`export default function InlineWorker(){
        const url=URL.createObjectURL(new Blob([${JSON.stringify(worker.outputFiles[0].text)}],{type:'text/javascript'}))
        try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
    }`}
  })
}}
const result=await build({plugins:[inlineWorker],entryPoints:['src/main.ts'],format:'iife',bundle:true,minify:!profile,write:false,target:browserTarget,loader:{'.jpg':'dataurl','.webp':'dataurl','.png':'dataurl','.glb':'dataurl','.mp3':'dataurl'},legalComments:'inline'})
const data=indexedPayload()
let styles=await read('src/game.css')
for(const file of ['april-menu.webp','arrival.webp','arrival-portrait.webp']){
  const image=await readFile('assets/'+file,'base64')
  styles=styles.replaceAll('../assets/'+file,'data:image/webp;base64,'+image)
}
const license=await Promise.all(['assets/streets-gl-LICENSE.txt','assets/canopy-CREDITS.txt','assets/audio-CREDITS.txt','node_modules/three/LICENSE','assets/garage-CREDITS.txt','assets/lada2107-CREDITS.txt','assets/sam-pedestrian-CREDITS.txt','assets/zaporizhzhia-arms-CREDITS.txt'].map(read))
// The single file has no asset folder beside it, so the icons travel as data URIs.
const icon='data:image/svg+xml;base64,'+await readFile('assets/zaporizhzhia-arms.svg','base64')
const touchIcon='data:image/png;base64,'+await readFile('assets/zaporizhzhia-arms-180.png','base64')
const html=(await read('index.html')).replace('./assets/zaporizhzhia-arms.svg',()=>icon).replace('./assets/zaporizhzhia-arms-180.png',()=>touchIcon).replace('<link rel="stylesheet" href="./src/game.css">',()=>'<style>'+styles+'</style>').replace('<!--ARRIVAL-->',()=>'<script>'+previewScript(data,'inline').replaceAll('</script','<\\/script')+'</script>').replace('CITYDATA',()=>data).replace('<script type="module" src="./src/launch.ts"></script>',()=>'<script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
await mkdir('dist',{recursive:true})
// Write beside the target and rename: QA runs in parallel sessions read this
// file while another rebuilds it, and a partial 65 MB file fails to parse.
const out=profile?'dist/Zaporizhzhia-profile.html':'dist/Zaporizhzhia.html'
await writeFile(out+'.'+process.pid+'.tmp',html+'\n<!-- '+license.join('\n')+' -->')
await rename(out+'.'+process.pid+'.tmp',out)
console.log('Standalone game built · '+(html.length/1e6).toFixed(1)+' MB')
