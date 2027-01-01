import {createHmac} from 'node:crypto'
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {isHashedAsset,limits,retainReleaseAssets} from '../retainRelease.mjs'

// A public repository can restore default-branch caches. Never trust their
// contents without the protected environment's signature over names and bytes.
export function signature(dir,key){
  const mac=createHmac('sha256',key)
  let total=0
  const names=readdirSync(dir).sort()
  if(names.length>limits.maxExtraFiles)throw Error('Too many cached files')
  for(const name of names){
    const file=join(dir,name),stat=lstatSync(file)
    total+=stat.size
    if(!isHashedAsset(name)||!stat.isFile()||total>limits.maxExtraBytes)throw Error('Invalid cache entry')
    mac.update(JSON.stringify([name,stat.size])).update(readFileSync(file))
  }
  return mac.digest('hex')
}

export async function prepare(outDir,root,key,options={}){
  if(!key||key.length<32)throw Error('Missing cache authentication key')
  const cacheDir=join(root,'assets'),stamp=join(root,'signature')
  if(existsSync(root)){
    try{
      if(!lstatSync(root).isDirectory()||!lstatSync(cacheDir).isDirectory()||
        !lstatSync(stamp).isFile()||lstatSync(stamp).size!==64||
        signature(cacheDir,key)!==readFileSync(stamp,'utf8'))throw Error()
    }catch{
      // Quarantine a corrupt restore outside the cache upload path.
      renameSync(root,root+'.rejected')
      console.warn('Ignoring invalid published asset cache')
    }
  }
  mkdirSync(cacheDir,{recursive:true})
  // Cold runners previously stopped after 75 s. Keep the longer deadline
  // exclusive to this isolated job, and require every selected file.
  try{
    await retainReleaseAssets({outDir,budgetMs:720000,spacingMs:180,...options,cacheDir,strict:true})
  }finally{
    // Only bytes verified against the live manifest were copied. A later
    // attempt can resume a cold fill, but this job still fails on any gap.
    writeFileSync(stamp,signature(cacheDir,key))
  }
}

if(import.meta.main)await prepare(process.argv[2],process.argv[3],process.env.CACHE_AUTH)
