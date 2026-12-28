// The packed map takes about 8 s to compute and depends only on data/ and the
// world code, so a rebuild after any other edit can reuse it.
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {globSync,mkdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=dirname(fileURLToPath(import.meta.url)),dir=join(root,'node_modules/.cache/zp-payload')

async function path(){
  const {metafile}=await build({absWorkingDir:root,entryPoints:['indexedPayload.mjs'],bundle:true,write:false,metafile:true,
    treeShaking:false,platform:'node',format:'esm',packages:'external',logLevel:'silent'})
  const hash=createHash('sha256').update(process.version)
  for(const file of [...new Set([...Object.keys(metafile.inputs),...globSync('data/**/*.{json,bin}',{cwd:root}),'pnpm-lock.yaml'])].sort()){
    hash.update('\0'+file+'\0').update(readFileSync(join(root,file)))
  }
  return join(dir,hash.digest('hex'))
}

export async function storePayload(payload,file){
  file??=await path()
  mkdirSync(dir,{recursive:true})
  writeFileSync(file+'.'+process.pid+'.tmp',payload)
  renameSync(file+'.'+process.pid+'.tmp',file)
  const old=globSync(join(dir,'*')).map(f=>[f,statSync(f).mtimeMs]).sort((a,b)=>b[1]-a[1]).slice(4)
  for(const [f] of old)rmSync(f,{force:true})
}

export async function cachedPayload(compute){
  const file=await path()
  try{return readFileSync(file,'utf8')}catch{}
  const payload=compute()
  await storePayload(payload,file)
  return payload
}
