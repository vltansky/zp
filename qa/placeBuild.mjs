// Immutable offline snapshots, shared only between worktrees of this checkout.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {constants,copyFileSync,existsSync,globSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {acquire} from './schedule.mjs'

const root=resolve(import.meta.dirname,'..')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
export const fileHash=file=>hash(readFileSync(file))

// Use bytes, including untracked inputs and removals. mtimes and HEAD both miss edits.
// mapChanges() embeds changelog text and locations but discards JPEG contents.
export function buildKey(cwd=root){
  const inputs=globSync(['src/**/*','assets/**/*','data/**/*','changes/*','*.mjs','qa/readCss.mjs','qa/cameras.json','qa/*Views.json',
    'index.html','NOTICE','LICENSE','package.json','pnpm-lock.yaml','tsconfig.json',
    'node_modules/three/LICENSE','node_modules/fflate/LICENSE'],{cwd}).sort()
  const digest=createHash('sha256').update(JSON.stringify([process.version,process.versions.zlib,process.platform,process.arch]))
  for(const name of inputs){
    const path=join(cwd,name)
    if(!statSync(path).isFile())continue
    digest.update(name+'\0')
    if(!/^changes\/.*\.jpg$/.test(name))digest.update(fileHash(path))
  }
  return digest.digest('hex')
}

function sharedCache(){
  const repo=execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{cwd:root,encoding:'utf8'}).trim()
  const path=join(tmpdir(),'zp-place-'+hash(repo).slice(0,16))
  mkdirSync(path,{mode:0o700,recursive:true})
  const info=lstatSync(path)
  if(!info.isDirectory()||process.getuid&&(info.uid!==process.getuid()||(info.mode&0o077)))throw Error('Unsafe permissions on '+path)
  return path
}

export function snapshot(cache,key,destination,make){
  const slot=join(cache,key),name='Zaporizhzhia.html'
  const copy=folder=>{
    const sha256=readFileSync(join(folder,'sha256'),'utf8')
    copyFileSync(join(folder,name),destination,constants.COPYFILE_FICLONE)
    if(fileHash(destination)!==sha256)throw Error('Corrupt snapshot in '+folder)
    return sha256
  }
  if(existsSync(slot)){
    try{return {cacheHit:true,sha256:copy(slot)}}
    catch(e){
      // A concurrent eviction is a miss. Never overwrite an existing key.
      if(e.code!=='ENOENT')throw e
    }
  }
  if(!make)return null
  const source=make()
  const staging=mkdtempSync(join(cache,'pending-'))
  try{
    copyFileSync(source,join(staging,name),constants.COPYFILE_FICLONE)
    writeFileSync(join(staging,'sha256'),fileHash(join(staging,name)))
    const sha256=copy(staging)
    try{renameSync(staging,slot)}
    catch(e){if(!['ENOTEMPTY','EEXIST'].includes(e.code))throw e}
    // Running tasks keep their own copies outside the bounded cache.
    const entries=readdirSync(cache).filter(x=>/^[a-f0-9]{64}$/.test(x))
      .map(x=>({path:join(cache,x),time:statSync(join(cache,x),{throwIfNoEntry:false})?.mtimeMs??0}))
    for(const old of entries.sort((a,b)=>b.time-a.time).slice(8))rmSync(old.path,{recursive:true,force:true})
    return {cacheHit:false,sha256}
  }finally{rmSync(staging,{recursive:true,force:true})}
}

export async function freezeBuild(destination){
  const start=Date.now()
  // Reading a published snapshot into the task's own folder never touches
  // dist/. Only an actual build needs exclusive access to this worktree.
  const cache=sharedCache(),initial=buildKey()
  const hit=snapshot(cache,initial,destination)
  if(hit)return {...hit,key:initial,buildMs:Date.now()-start}
  const release=await acquire('tree','place snapshot')
  try{
    const done=await acquire('standalone','place snapshot')
    try{
      const key=buildKey()
      const result=snapshot(cache,key,destination,()=>{
        execFileSync(process.execPath,['build.mjs'],{cwd:root,env:{...process.env,ZP_PROFILE:'0'},stdio:['ignore','ignore','inherit']})
        if(buildKey()!==key)throw Error('Inputs changed during capture build. Retry on stable sources.')
        return join(root,'dist/Zaporizhzhia.html')
      })
      return {...result,key,buildMs:Date.now()-start}
    }finally{done()}
  }finally{release()}
}
