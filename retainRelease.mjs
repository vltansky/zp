import {existsSync,rmSync,readdirSync,renameSync,statSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'

// A Wix release replaces every file of the site. A page opened before it still
// asks for its own hashed chunks and district packs, which then answered 404
// (#240). Every file in assets/ carries a content hash, so files of earlier
// releases can sit beside the new ones without ever mixing two maps. The
// production build reads the manifest published with the live release, fetches
// the earlier files the new build no longer has, and publishes them again
// together with an updated manifest.
export const manifestName='release-assets.json'
export const liveSite='https://www.vltansky.com/zp/'

const hour=60*60*1000
export const limits={
  // Longer than any open page seen in telemetry (the oldest error came 3.5 h after opening).
  maxAgeMs:6*hour,
  // Wix accepts at most 5,000 static files per release; the site ships about 1,580.
  maxExtraFiles:1500,
  maxExtraBytes:200*1024*1024,
  // The whole step, manifest and downloads together.
  budgetMs:75000,
  parallel:16
}

// Vite hashes are 8 base64url characters, the city packs use 16 hex characters.
const hashed=/^[\w.-]+-(?:[\w-]{8}|[0-9a-f]{16})\.(?:js|css|bin|webp|png|jpe?g|svg|hdr|mp3)$/
export const isHashedAsset=name=>typeof name==='string'&&hashed.test(name)

export function productionRelease(env=process.env){
  // The site builds main for production. Its preview job builds another branch
  // on a preview ref and must not publish production files.
  return env.ZP_WIX_HOSTED==='1'&&env.GITHUB_ACTIONS==='true'&&env.GITHUB_REF==='refs/heads/main'
}

function currentAssets(assetsDir){
  const files=new Map()
  for(const name of readdirSync(assetsDir)){
    if(!isHashedAsset(name))continue
    const stat=statSync(join(assetsDir,name))
    if(stat.isFile())files.set(name,stat.size)
  }
  return files
}

// Returns the manifest entries, or null when the body is not a manifest of ours
// (an error page, a truncated copy or another format).
export function parseManifest(text){
  let data
  try{data=JSON.parse(text)}catch{return null}
  if(!data||data.version!==1||!data.files||typeof data.files!=='object'||Array.isArray(data.files))return null
  const entries=[]
  for(const [name,meta] of Object.entries(data.files)){
    const seen=Number(meta?.seen),bytes=Number(meta?.bytes)
    if(!isHashedAsset(name)||!Number.isFinite(seen)||!Number.isFinite(bytes)||bytes<0)continue
    entries.push({name,seen,bytes})
  }
  return entries
}

// Picks earlier files to keep: newest releases first, each release (files last
// seen in the same build) whole or not at all, within age, file and byte caps.
export function planRetention(entries,current,{now=Date.now(),maxAgeMs=limits.maxAgeMs,maxExtraFiles=limits.maxExtraFiles,maxExtraBytes=limits.maxExtraBytes}={}){
  const buckets=new Map()
  let expired=0
  for(const entry of entries){
    if(current.has(entry.name))continue
    // A clock ahead of ours does not make a file younger than this build.
    const seen=Math.min(entry.seen,now)
    if(now-seen>maxAgeMs){expired++;continue}
    let bucket=buckets.get(entry.seen)
    if(!bucket)buckets.set(entry.seen,bucket={seen,bytes:0,files:[]})
    bucket.bytes+=entry.bytes
    bucket.files.push({...entry,seen})
  }
  const kept=[],releases=[]
  let bytes=0,files=0,overBudget=0,full=false
  for(const bucket of [...buckets.values()].sort((a,b)=>b.seen-a.seen)){
    if(!full&&files+bucket.files.length<=maxExtraFiles&&bytes+bucket.bytes<=maxExtraBytes){
      kept.push(...bucket.files)
      releases.push(bucket)
      files+=bucket.files.length
      bytes+=bucket.bytes
    }else{
      full=true
      overBudget+=bucket.files.length
    }
  }
  return {kept,releases,bytes,expired,overBudget}
}

function writeAtomic(path,data){
  const tmp=path+'.'+process.pid+'.tmp'
  writeFileSync(tmp,data,{flag:'wx'})
  renameSync(tmp,path)
}

function looksLikeHtml(bytes){
  const head=Buffer.from(bytes.subarray(0,64)).toString('utf8').trimStart().toLowerCase()
  return head.startsWith('<')
}

async function fetchWithin(url,deadline,init={}){
  const left=deadline-Date.now()
  if(left<=0)throw Error('retention time limit')
  return fetch(url,{...init,signal:AbortSignal.timeout(left),redirect:'follow'})
}

async function readManifest(site,deadline,log){
  // The query keeps any shared cache from answering with an older manifest.
  const url=new URL(manifestName,site)
  url.searchParams.set('t',String(Date.now()))
  const response=await fetchWithin(url,deadline,{cache:'no-store',headers:{'cache-control':'no-cache'}})
  if(response.status===404){log('No published manifest yet; keeping only this release.');return null}
  if(!response.ok)throw Error('Manifest HTTP '+response.status)
  const entries=parseManifest(await response.text())
  if(!entries)throw Error('Published manifest is not readable')
  return entries
}

async function download(site,file,assetsDir,deadline){
  const response=await fetchWithin(new URL('assets/'+file.name,site),deadline)
  if(response.status!==200){void response.body?.cancel().catch(()=>{});return null}
  if(/text\/html/i.test(response.headers.get('content-type')??'')){void response.body?.cancel().catch(()=>{});return null}
  const bytes=new Uint8Array(await response.arrayBuffer())
  // A missing file can come back as a page. The manifest records the size.
  if(bytes.length!==file.bytes||looksLikeHtml(bytes))return null
  const dest=join(assetsDir,file.name)
  try{writeFileSync(dest,bytes,{flag:'wx'})}catch(error){if(error?.code!=='EEXIST')throw error}
  return file
}

export async function retainReleaseAssets({outDir,site=liveSite,now=Date.now(),budgetMs=limits.budgetMs,log=console.log,...caps}){
  const started=Date.now(),deadline=started+budgetMs
  const assetsDir=join(outDir,'assets')
  const current=currentAssets(assetsDir)
  const kept=[]
  let note=''
  try{
    const entries=await readManifest(site,deadline,log)
    if(entries){
      const plan=planRetention(entries,current,{now,...caps})
      // Releases stay whole: a release with a file that did not download is dropped.
      const queue=plan.releases.map(bucket=>({bucket,got:[],failed:false,left:bucket.files.length}))
      const jobs=queue.flatMap((item,index)=>item.bucket.files.map(file=>({item,index,file})))
      let next=0
      async function worker(){
        while(next<jobs.length){
          const job=jobs[next++]
          if(job.item.failed)continue
          if(Date.now()>=deadline){job.item.failed=true;continue}
          let got=null
          try{got=await download(site,job.file,assetsDir,deadline)}catch{got=null}
          if(got)job.item.got.push(got)
          else job.item.failed=true
        }
      }
      await Promise.all(Array.from({length:Math.min(limits.parallel,jobs.length)},worker))
      // Dropping a newer release also drops older ones, so the kept window has no holes.
      let cut=false
      for(const item of queue){
        if(item.failed)cut=true
        if(!cut)kept.push(...item.got)
        else for(const file of item.got){
          // Leave no stray file of a dropped release behind.
          try{rmSync(join(assetsDir,file.name),{force:true})}catch{}
        }
      }
      const keptBytes=kept.reduce((sum,file)=>sum+file.bytes,0)
      note=`kept ${kept.length} earlier files (${(keptBytes/1048576).toFixed(1)} MiB); `+
        `${plan.expired} expired, ${plan.overBudget} over budget`
    }
  }catch(error){
    note='earlier files not kept: '+(error instanceof Error?error.message:String(error))
  }
  const files={}
  for(const [name,bytes] of current)files[name]={seen:now,bytes}
  for(const file of kept)if(!current.has(file.name)&&existsSync(join(assetsDir,file.name)))files[file.name]={seen:file.seen,bytes:file.bytes}
  writeAtomic(join(outDir,manifestName),JSON.stringify({version:1,builtAt:now,files}))
  log(`Release assets: ${current.size} current, ${note||'nothing earlier to keep'} (${((Date.now()-started)/1000).toFixed(1)} s).`)
  return {current:current.size,kept:kept.length}
}

export const retainRelease={
  name:'retain-release-assets',
  apply:'build',
  // After the bundle, the service worker list and every other plugin wrote dist.
  enforce:'post',
  async closeBundle(){
    if(!productionRelease())return
    const outDir=resolve(this.environment?.config?.build?.outDir??'dist')
    const root=this.environment?.config?.root
    try{
      await retainReleaseAssets({outDir:root&&!outDir.startsWith('/')?resolve(root,outDir):outDir})
    }catch(error){
      // Never fail a release because earlier files could not be kept.
      console.warn('Release asset retention skipped: '+(error instanceof Error?error.message:String(error)))
    }
  }
}
