import {mkdirSync,readFileSync,lstatSync,existsSync,rmSync,readdirSync,renameSync,statSync,writeFileSync} from 'node:fs'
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
  // 96.3% of real sessions finish within 1 h (48 h telemetry, 9,267 runs); longer tabs get
  // live relay notices and silent reload after 10 min hidden.
  maxAgeMs:1*hour,
  // Wix accepts at most 5,000 static files per release; the site ships ~865 per build.
  maxExtraFiles:1500,
  // Covers ~10 deploys/h (~18 MB JS each) plus occasional district pack rebuilds for a full hour.
  maxExtraBytes:250*1024*1024,
  // The whole step, manifest and downloads together.
  budgetMs:75000,
  parallel:16
}

// Vite hashes are 8 base64url characters, the city packs use 16 hex characters.
const hashed=/^[\w.-]+-(?:[\w-]{8}|[0-9a-f]{16})\.(?:js|css|bin|webp|png|jpe?g|svg|hdr|mp3)$/
// The save bridge hashes its own script. Keep decoder and fault data narrowly
// scoped so a manifest cannot add arbitrary text or WebAssembly files.
const specialized=/^(?:restore-[0-9a-f]{12}\.js|draco_decoder-[\w-]{8}\.wasm|faults-[\w-]{8}\.txt)$/
export const isHashedAsset=name=>typeof name==='string'&&(hashed.test(name)||specialized.test(name))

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

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))

// Downloads one earlier file. Returns the file, 'gone' when the site answers
// that it no longer has it (or answers with something else), or 'failed' when
// the network, the time limit or the server kept it from arriving.
async function download(site,file,assetsDir,deadline,pace){
  let gone=false
  for(const wait of [0,700,2000]){
    if(wait)await pause(wait)
    if(pace)await pace.request(deadline)
    if(Date.now()>=deadline)return 'failed'
    try{
      const url=new URL('assets/'+file.name,site)
      // A retry asks past any cached error.
      if(wait)url.searchParams.set('t',String(Date.now()))
      const response=await fetchWithin(url,deadline,wait?{cache:'reload'}:{})
      if(pace&&response.status!==200)pace.failure(response.status,response.headers.get('retry-after'))
      if(response.status===404||response.status===410){void response.body?.cancel().catch(()=>{});gone=true;continue}
      if(response.status!==200){void response.body?.cancel().catch(()=>{});gone=false;continue}
      if(/text\/html/i.test(response.headers.get('content-type')??'')){void response.body?.cancel().catch(()=>{});gone=true;continue}
      const bytes=new Uint8Array(await response.arrayBuffer())
      // A missing file can come back as a page. The manifest records the size.
      if(bytes.length!==file.bytes||looksLikeHtml(bytes)){gone=true;continue}
      const dest=join(assetsDir,file.name)
      try{writeFileSync(dest,bytes,{flag:'wx'})}catch(error){if(error?.code!=='EEXIST')throw error}
      return file
    }catch{gone=false;pace?.failure('network')}
  }
  return gone?'gone':'failed'
}

// All workers share one request clock. A throttled origin needs a single
// quiet interval, not independent retry bursts from every worker.
function requestPacer(spacingMs,log){
  let next=0
  const counts=new Map()
  return {
    async request(deadline){
      while(next>Date.now()&&Date.now()<deadline)await pause(Math.max(1,Math.min(next,deadline)-Date.now()))
      next=Date.now()+spacingMs
    },
    failure(status,retry){
      const count=(counts.get(status)??0)+1
      counts.set(status,count)
      if(count===1)log(`Release asset response: ${status}`)
      if(spacingMs&&(status===429||status===403)){
        const seconds=Math.min(180,Math.max(30,Number(retry)||60))
        next=Math.max(next,Date.now()+seconds*1000)
      }
    }
  }
}

export async function retainReleaseAssets({outDir,site=liveSite,now=Date.now(),budgetMs=limits.budgetMs,log=console.log,strict=false,cacheDir,spacingMs=0,...caps}){
  const started=Date.now(),deadline=started+budgetMs
  const assetsDir=join(outDir,'assets')
  const current=currentAssets(assetsDir)
  const kept=[],unverified=[]
  let note=''
  try{
    const entries=await readManifest(site,deadline,log)
    if(strict&&!entries?.length)throw Error('No published release manifest')
    if(entries){
      // The protected runner authenticates the cache before mounting it. Only
      // files still selected by the live manifest can enter a new package.
      if(cacheDir)mkdirSync(cacheDir,{recursive:true})
      const plan=planRetention(entries,current,{now,...caps})
      // Releases stay whole: a release with a file the site no longer has is dropped.
      const queue=plan.releases.map(bucket=>({bucket,got:[],gone:[],failed:[]}))
      const jobs=queue.flatMap(item=>item.bucket.files.map(file=>({item,file})))
      const pace=strict?requestPacer(spacingMs,log):null
      let next=0,hits=0
      async function worker(){
        while(next<jobs.length){
          const job=jobs[next++]
          if(cacheDir){
            const path=join(cacheDir,job.file.name)
            if(existsSync(path)&&lstatSync(path).isFile()){
              const bytes=readFileSync(path)
              if(bytes.length===job.file.bytes&&!looksLikeHtml(bytes)){
                writeFileSync(join(assetsDir,job.file.name),bytes,{flag:'wx'})
                job.item.got.push(job.file)
                hits++
                continue
              }
            }
          }
          const got=await download(site,job.file,assetsDir,deadline,pace)
          if(got==='gone')job.item.gone.push(job.file)
          else if(got==='failed')job.item.failed.push(job.file)
          else job.item.got.push(got)
        }
      }
      await Promise.all(Array.from({length:Math.min(limits.parallel,jobs.length)},worker))
      if(cacheDir)log(`Published assets: ${hits} cache hits, ${jobs.length-hits} requested, ${jobs.length} selected`)
      const dropped=[]
      for(const item of queue){
        const age=Math.round((now-Math.min(item.bucket.seen,now))/60000)
        if(item.gone.length){
          dropped.push(`${age} min old (${item.gone.length} of ${item.bucket.files.length} files gone)`)
          for(const file of item.got){
            // Leave no stray file of a dropped release behind.
            try{rmSync(join(assetsDir,file.name),{force:true})}catch{}
          }
          continue
        }
        kept.push(...item.got)
        if(item.failed.length){
          // A file that did not arrive after retries may still be on the site,
          // kept by the site's own copy of earlier releases. Remember it, so a
          // later build can fetch it again instead of forgetting that release.
          unverified.push(...item.failed)
          if(!strict)log(`Release assets: ${item.failed.length} of ${item.bucket.files.length} files of the release ${age} min old did not download; kept in the manifest for the next build.`)
        }
      }
      if(cacheDir){
        const selected=new Set(kept.map(file=>file.name))
        for(const name of readdirSync(cacheDir))if(!selected.has(name))rmSync(join(cacheDir,name))
        for(const file of kept)writeAtomic(join(cacheDir,file.name),readFileSync(join(assetsDir,file.name)))
      }
      // Dry runs must not silently green-light a partial package. The legacy
      // site still has a second cache and retains its original fallback.
      if(strict&&(unverified.length||dropped.length)){
        throw Error(`Release incomplete: ${unverified.length} unverified, ${dropped.length} missing groups`)
      }
      const keptBytes=kept.reduce((sum,file)=>sum+file.bytes,0)
      note=`kept ${kept.length} earlier files (${(keptBytes/1048576).toFixed(1)} MiB); `+
        `${plan.expired} expired, ${plan.overBudget} over budget`+
        (dropped.length?`; dropped releases: ${dropped.join(', ')}`:'')+
        (unverified.length?`; ${unverified.length} not downloaded`:'')
    }
  }catch(error){
    if(strict)throw error
    note='earlier files not kept: '+(error instanceof Error?error.message:String(error))
  }
  const files={}
  for(const [name,bytes] of current)files[name]={seen:now,bytes}
  for(const file of kept)if(!current.has(file.name)&&existsSync(join(assetsDir,file.name)))files[file.name]={seen:file.seen,bytes:file.bytes}
  for(const file of unverified)if(!current.has(file.name)&&!files[file.name])files[file.name]={seen:file.seen,bytes:file.bytes}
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
