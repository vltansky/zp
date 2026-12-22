import {build} from 'esbuild'
import {join} from 'node:path'
import {browserTarget} from './browserTarget.mjs'

// Embed all workers for file://, including the web build's separate terrain script.
export const inlineWorker={name:'inline-worker',setup(builder){
  builder.onResolve({filter:/\?worker(?:&inline)?$/},({path,resolveDir})=>({path:join(resolveDir,path.replace(/\?worker(?:&inline)?$/,'')),namespace:'worker'}))
  builder.onLoad({filter:/.*/,namespace:'worker'},async({path})=>{
    const worker=await build({entryPoints:[path],loader:{'.webp':'empty','.png':'empty','.jpg':'empty'},bundle:true,minify:true,write:false,target:browserTarget})
    return {contents:`export default function InlineWorker(){
        const url=URL.createObjectURL(new Blob([${JSON.stringify(worker.outputFiles[0].text)}],{type:'text/javascript'}))
        try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
    }`}
  })
}}
