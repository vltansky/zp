// Runs Chrome checks listed in qa/scripts.json and tells expected failures from new ones.
//   pnpm qa                       list scripts and their flags
//   pnpm qa gate roads            run these (extra args after -- replace manifest args)
//   pnpm qa --affected [base]     scripts touched by changes since base (default origin/main)
//   pnpm qa --affected --sweeps   also include city-wide sweeps (otherwise only run on owner edits)
//   pnpm qa --all | --failed      everything runnable | what failed in the last run
//   pnpm qa --resume              continue the last plan, or add --resume to an explicit selection
//   pnpm qa --known               the recorded known failures, to see which still fail and why
//   --jobs N  parallel Chrome runs (timing scripts always run alone, last)   --dry  only print the plan
// Logs go to dist/qa/<name>.log, the summary to dist/qa/summary.json. Exit 1 on an unexpected failure.
import {execFileSync,spawn} from 'node:child_process'
import {createReadStream,createWriteStream,existsSync,readFileSync} from 'node:fs'
import {readFile,stat} from 'node:fs/promises'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {availableParallelism} from 'node:os'
import {dirname,extname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {status as classify} from './failure.mjs'
import {changedFiles,importGraph} from './affectedSpecs.mjs'
import {browserPlan,runtimeFiles} from './browserSelection.mjs'
import {acquire,browserLimit,domLimit} from './schedule.mjs'
import {chromeArgs,freshStandalone,hashStandalone,standalone,staleBuild} from './harness.mjs'
import {checkpointPath,inputKeys,readProgress,recordBrowserPass,recordTreePass,remainingWork,reusable,saveProgress,sharedPassDir,stillPassingBrowser,treeId} from './browserProgress.mjs'
import {chromium} from 'playwright'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const manifest=JSON.parse(await readFile(join(root,'qa/scripts.json'),'utf8'))
const scripts=new Map(Object.entries(manifest.scripts))
const logs=join(root,'dist/qa')

const argv=process.argv.slice(2)
const dash=argv.indexOf('--')
const flags=dash<0?argv:argv.slice(0,dash)
const extra=dash<0?undefined:argv.slice(dash+1)
const option=name=>{const i=flags.indexOf(name);return i<0?undefined:flags[i+1]&&!flags[i+1].startsWith('--')?flags[i+1]:true}
const resume=flags.includes('--resume')
const fresh=flags.includes('--fresh')
const checkpoint=checkpointPath(root)
const sharedPasses=sharedPassDir(root)
const last=readProgress(checkpoint)
if(resume&&extra)throw Error('Run custom arguments fresh without --resume')
const dry=flags.includes('--dry')
const named=flags.filter((f,i)=>!f.startsWith('--')&&!['--jobs','--affected'].includes(flags[i-1]))

function list(){
  for(const [name,e] of scripts){
    const tags=[e.timing&&'timing',e.smoke&&'smoke',e.sweep&&'sweep',e.manual&&'manual',e.args&&'args '+e.args.join(' ')].filter(Boolean).join(', ')
    console.log(name.padEnd(22),tags.padEnd(28),e.known?'known: '+e.known.reason:e.manual??'')
  }
}

let scan
async function browserInputs(){
  return scan??=scanInputs().catch(error=>{
    console.warn('Browser import scan failed, widening selection and disabling reuse:',error.message)
  })
}
async function scanInputs(){
  const entries=[...scripts].filter(([,e])=>!e.manual).map(([n])=>'qa/'+n+'.mjs')
  const inputs=await importGraph()(entries)
  for(const [file,input] of Object.entries(inputs)){
    if(!/^qa\/.*\.(mjs|ts)$/.test(file))continue
    for(const path of runtimeFiles(await readFile(join(root,file),'utf8'),file))input.imports.push({path})
  }
  return inputs
}

let scriptSources
async function browserSources(){
  return scriptSources??=Promise.all(
    [...scripts].filter(([,e])=>!e.manual).map(async([n])=>[n,await readFile(join(root,'qa',n+'.mjs'),'utf8')])
  ).then(entries=>new Map(entries))
}

async function affected(base,includeSweeps){
  const changed=changedFiles(base)
  const inputs=await browserInputs()
  const sources=await browserSources()
  console.log(`${changed.length} changed files since ${base}`)
  const skipped=new Map()
  const plan=browserPlan(scripts,changed,inputs,sources,{includeSweeps,skipped})
  if(skipped.size)console.log(`Skipped ${skipped.size} city-wide sweeps (pass --sweeps to include): ${[...skipped.keys()].join(', ')}`)
  return plan
}

// Scripts that explicitly test file://, standalone packaging, or offline mode.
const standaloneOnly=new Set(['offline','launchGate','mobileBootProfile','arrival','welcome','firstSteps','repeatStart'])
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.bin':'application/octet-stream','.webp':'image/webp','.png':'image/png',
  '.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'}

const headlessCache=new Map()
function isHeadlessNode(name){
  if(headlessCache.has(name))return headlessCache.get(name)
  const file=join(root,'qa',name+'.mjs')
  let ok=false
  if(existsSync(file)){
    const txt=readFileSync(file,'utf8')
    ok=txt.includes('./headlessDom.mjs')&&!txt.includes('./harness.mjs')&&!txt.includes('./mount.mjs')
  }
  headlessCache.set(name,ok)
  return ok
}

// Lightweight DOM-only mount scripts do not use WebGL or build a full World,
// so several can run concurrently on one shared Chrome server without GPU contention.
const domCache=new Map()
function isLightweightDom(name){
  if(domCache.has(name))return domCache.get(name)
  const entry=scripts.get(name)
  const file=join(root,'qa',name+'.mjs')
  let ok=false
  if(entry&&!entry.timing&&!entry.turns&&existsSync(file)){
    const txt=readFileSync(file,'utf8')
    ok=/from\s+['"]\.\/mount\.mjs['"]/.test(txt)&&
      !/\b(?:openGame|loadGame|freshStandalone|standalone)\b|Zaporizhzhia\.html|dist\/index/.test(txt)&&
      !/WebGLRenderer|getContext\(['"]webgl|models:\s*true|cityJson|readFile\([^)]*data\/city\.json/.test(txt)
  }
  domCache.set(name,ok)
  return ok
}

function isMountOnly(name){
  const file=join(root,'qa',name+'.mjs')
  if(!existsSync(file))return false
  const txt=readFileSync(file,'utf8')
  return /from\s+['"]\.\/mount\.mjs['"]/.test(txt)&&
    !/\b(?:openGame|loadGame|freshStandalone|standalone)\b|Zaporizhzhia\.html|dist\/index/.test(txt)
}

function usesHttp(name){
  const entry=scripts.get(name)
  if(entry.timing||standaloneOnly.has(name)||entry.args?.some(a=>a.includes('{game}'))||isHeadlessNode(name))return false
  // Scripts that synchronously force district.load(Infinity) across arbitrary cells
  // assume all districts are resident (standalone), not streamed lazily over HTTP dist/.
  const file=join(root,'qa',name+'.mjs')
  return !(existsSync(file)&&/district\.load\(Infinity\)/.test(readFileSync(file,'utf8')))
}

async function startDistServer(){
  const distDir=join(root,'dist')
  const server=createServer(async(req,res)=>{
    const clean=decodeURIComponent((req.url??'/').split('?')[0])
    const rel=clean.startsWith('/zp/')?clean.slice(4):clean.slice(1)
    const file=resolve(distDir,rel||'index.html')
    if(!file.startsWith(distDir)){res.writeHead(403).end();return}
    const info=await stat(file).catch(()=>undefined)
    if(!info||!info.isFile()){res.writeHead(404).end();return}
    res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream')
    res.setHeader('Cache-Control',rel.startsWith('assets/')?'public, max-age=3600, immutable':'no-cache')
    createReadStream(file).on('error',()=>res.end()).pipe(res)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  server.unref()
  return {url:`http://127.0.0.1:${server.address().port}/zp/`,close:()=>new Promise(r=>server.close(r))}
}

function run(name,wsEndpoint,distUrl){
  const entry=scripts.get(name)
  const out=join('dist/qa',name)
  const args=(extra??entry.args??[]).map(a=>a.replace('{out}',out).replace('{game}','dist/Zaporizhzhia.html'))
  const log=join(logs,name+'.log')
  const started=Date.now()
  const useHttp=distUrl&&usesHttp(name)
  return new Promise((resolveRun,reject)=>{
    const stream=createWriteStream(log)
    // The runner builds once up front; scripts then test exactly that file.
    const preload=entry.timing?['--import',join(root,'qa/timing.mjs')]:[]
    const env={...process.env,ZP_NO_REBUILD:'1',ZP_QA_TURNS:entry.turns?name:'',
      ...(!entry.timing&&wsEndpoint&&!entry.turns?{ZP_QA_WS_ENDPOINT:wsEndpoint}:{}),
      ...(useHttp?{ZP_QA_DIST_URL:distUrl}:{})}
    const child=spawn(process.execPath,[...preload,join('qa',name+'.mjs'),...args],{cwd:root,env,stdio:['ignore','pipe','pipe']})
    child.stdout.pipe(stream,{end:false})
    child.stderr.pipe(stream,{end:false})
    // Surface contention while the child is waiting, before its log is complete.
    if(entry.turns)child.stderr.pipe(process.stderr,{end:false})
    if(entry.timing)child.stderr.on('data',chunk=>{
      for(const line of String(chunk).split('\n'))if(line.startsWith('qa/timing: waiting'))console.error(line)
    })
    child.on('close',async code=>{
      await new Promise(r=>stream.end(r))
      if(entry.turns&&code===75){
        reject(Object.assign(Error('QA busy, '+name+' could not acquire a browser turn.'),{exitCode:75}))
        return
      }
      const seconds=Math.round((Date.now()-started)/1000)
      const status=classify(entry,code,entry.known&&code!==0?await readFile(log,'utf8'):'')
      console.log(`${status.padEnd(6)} ${name.padEnd(22)} ${String(seconds).padStart(4)}s  ${log.replace(root+'/','')}${status==='fixed'?'  (passes now: drop "known" from qa/scripts.json)':''}`)
      // A known failure can hide a new one: show its first error next to the recorded reason.
      if(status==='known'){
        const first=(await readFile(log,'utf8')).split('\n').find(l=>/Error|assert/i.test(l))?.trim().slice(0,160)
        console.log(`       expected: ${entry.known.reason}\n       got:      ${first??'(no error line)'}`)
      }
      resolveRun({name,args,code,seconds,status,log})
    })
  })
}

async function pool(names,size,useServer,complete,distUrl,slotKind){
  const queue=[...names]
  // For lightweight DOM-only mount scripts, share one Chrome server across all
  // concurrent workers so we pay cold Chrome startup only once.
  let sharedServer
  const workers=await Promise.allSettled(Array.from({length:Math.min(size,queue.length)},async()=>{
    // Launch lazily after this worker owns a slot so queued worktrees
    // never spawn idle browsers.
    let server
    try{
      while(queue.length){
        const name=queue.shift()
        const entry=scripts.get(name)
        let release
        try{
          const waiting=Date.now()
          const headless=!entry.timing&&!entry.turns&&isHeadlessNode(name)
          const kind=slotKind??(entry.timing?'measured':headless?'cpu':'scenario')
          if(!entry.turns)release=await acquire(kind,name)
          const waitMs=Date.now()-waiting
          let ws
          if(useServer&&!entry.turns&&!headless){
            if(kind==='dom'){
              sharedServer??=chromium.launchServer({channel:'chrome',headless:true,args:chromeArgs}).catch(()=>undefined)
              ws=(await sharedServer)?.wsEndpoint()
            }else{
              server??=await chromium.launchServer({channel:'chrome',headless:true,args:chromeArgs}).catch(()=>undefined)
              ws=server?.wsEndpoint()
            }
          }
          complete({...await run(name,ws,headless?undefined:distUrl),waitMs})
        }catch(error){queue.length=0;throw error}
        finally{release?.()}
      }
    }finally{await server?.close()}
  }))
  await (await sharedServer)?.close()
  // Drain any active sibling before releasing dist on an admission timeout.
  const failed=workers.find(w=>w.status==='rejected')
  if(failed)throw failed.reason
}

const affectedBase=option('--affected')
const implicit=resume&&!affectedBase&&!named.length&&!['--all','--known','--failed'].some(f=>flags.includes(f))
if(implicit&&!last?.key)throw Error('No resumable QA plan in this worktree. Specify scenarios or --affected <base>.')
// Do not claim multiple queue positions on a host with only one browser.
const requested=Number(option('--jobs')??(implicit?(last.requested??1):affectedBase?browserLimit:1))
if(!Number.isSafeInteger(requested)||requested<1)throw Error('--jobs needs a positive integer')
const jobs=Math.min(requested,browserLimit)
const all=implicit?last.all:flags.includes('--all')
const known=implicit?last.known:flags.includes('--known')
const includeSweeps=implicit?Boolean(last.sweeps):flags.includes('--sweeps')
const ref=implicit?last.base:affectedBase===true?'origin/main':affectedBase
// A background fetch must not move the base of an interrupted --affected run.
const base=ref&&execFileSync('git',['rev-parse','--verify','--end-of-options',ref+'^{commit}'],{cwd:root,encoding:'utf8'}).trim()
let plan
if(all)plan=new Map([...scripts].filter(([,e])=>!e.manual).map(([n])=>[n,'all']))
else if(known)plan=new Map([...scripts].filter(([,e])=>e.known&&!e.manual).map(([n,e])=>[n,'known: '+e.known.reason]))
else if(flags.includes('--failed')){
  const previous=JSON.parse(await readFile(join(logs,'summary.json'),'utf8').catch(()=>'null'))??readProgress(checkpoint)??{results:[]}
  plan=new Map(previous.results.filter(r=>r.status==='FAIL').map(r=>[r.name,'failed last run']))
}else if(base)plan=await affected(base,includeSweeps)
else if(implicit)plan=new Map(last.names.map(n=>[n,'previous plan']))
else if(named.length)plan=new Map(named.map(n=>[n,'named']))
else{list();process.exit(0)}

const unknown=[...plan.keys()].filter(n=>!scripts.has(n))
if(unknown.length){console.error('Not in qa/scripts.json:',unknown.join(', '),'\nRun pnpm qa to list scripts.');process.exit(2)}
if(!plan.size){console.log('Nothing to run.');process.exit(0)}
// Start the longest surveys first so other workers can finish the short
// checks alongside them. Stable ties retain the requested order.
const regular=[...plan.keys()].filter(n=>!scripts.get(n).timing)
const timed=[...plan.keys()].filter(n=>scripts.get(n).timing)
if(requested>1)regular.sort((a,b)=>Number(!!scripts.get(b).long)-Number(!!scripts.get(a).long))
const names=[...regular,...timed]
const custom=extra!==undefined||names.some(n=>scripts.get(n).manual)
if(resume&&custom)throw Error('Run manual scenarios fresh without --resume')
const results=[]
try{
  const needsStandalone=names.some(n=>!isHeadlessNode(n)&&!isMountOnly(n))
  const waiting=Date.now()
  if(!dry&&needsStandalone)await acquire('tree','qa/run.mjs')
  const treeWaitMs=Date.now()-waiting
  let fingerprints={}
  const file=dry||!needsStandalone?standalone:await freshStandalone()
  const indexFile=join(root,'dist/index.html')
  const serve=(!dry||resume)&&needsStandalone&&existsSync(indexFile)&&!(await staleBuild(indexFile))
  const allowReuse=(resume||Boolean(base))&&!fresh&&!custom
  if(!custom&&(!dry||!needsStandalone||(allowReuse&&!(await staleBuild(file))))){
    const build=needsStandalone?(await hashStandalone(file)).sha256:null
    fingerprints=inputKeys(root,build,await browserInputs(),names,scripts,n=>serve&&usesHttp(n))
  }
  const {key,keys}=fingerprints
  const readTree=()=>{try{return treeId()}catch{return null}}
  const tree=!custom&&(!dry||allowReuse)?readTree():null
  const passes=allowReuse?reusable(resume?last:undefined,keys,names,scripts,{sharedDir:sharedPasses,allowShared:!fresh}):[]
  const done=new Set(passes.map(r=>r.name))
  if(allowReuse&&tree&&key){
    const remaining=names.filter(n=>{
      if(done.has(n))return false
      const entry=scripts.get(n)
      return entry&&!entry.timing&&!entry.manual&&!entry.smoke
    })
    if(remaining.length){
      const treePasses=stillPassingBrowser({
        names:remaining,scripts,tree,envKey:key,
        inputs:await browserInputs(),sources:await browserSources(),
        sharedDir:sharedPasses,cwd:root,
      })
      for(const pass of treePasses){
        passes.push(pass)
        done.add(pass.name)
      }
    }
  }
  if(resume||passes.length)console.log(`${resume?'Resume':'Cache'}: ${done.size} reusable, ${names.length-done.size} to run`+(!key?' (build unavailable)':!Object.keys(keys).length?' (missing dependency graph)':''))
  for(const n of names)console.log(`  ${n.padEnd(22)} ${done.has(n)?'reused pass':plan.get(n)}${scripts.get(n).manual?'  [manual: '+scripts.get(n).manual+']':''}`)
  const durations={...last?.durations}
  function progress(){
    const pending=names.filter(n=>!done.has(n))
    const estimate=remainingWork(pending,durations,scripts,jobs)
    const failed=results.filter(r=>r.status==='FAIL').map(r=>r.name)
    const wait=treeWaitMs+results.reduce((sum,r)=>sum+(r.reused?0:r.waitMs),0)
    const eta=estimate.unknown?estimate.unknown+' without estimates':'~'+estimate.seconds+'s left excluding queue'
    console.error(`qa: ${done.size}/${names.length} complete, ${Math.round(wait/1000)}s admission wait`+
      (pending.length?', '+eta:'')+(failed.length?', failed: '+failed.join(', '):''))
  }
  if(dry){
    if(resume)progress()
    process.exit(0)
  }

  results.push(...passes)
  const commit=result=>{
    if(result){
      results.push(result)
      done.add(result.name)
      if(result.status==='pass'){
        durations[result.name]=result.seconds
        if(!custom&&!result.reused&&keys?.[result.name]&&!scripts.get(result.name).timing&&!scripts.get(result.name).manual){
          recordBrowserPass(sharedPasses,result.name,keys[result.name],result.seconds)
          if(tree&&key&&readTree()===tree)recordTreePass(sharedPasses,key,tree,result.name,result.seconds)
        }
      }
    }
    const record={key,keys,base,all,known,sweeps:includeSweeps,requested,names,results,durations,treeWaitMs,complete:done.size===names.length}
    if(!custom)saveProgress(checkpoint,record)
    saveProgress(join(logs,'summary.json'),record)
    progress()
  }
  commit()
  const pending=regular.filter(n=>!done.has(n))
  const headlessPending=pending.filter(isHeadlessNode)
  const domPending=pending.filter(n=>!isHeadlessNode(n)&&isLightweightDom(n))
  const browserPending=pending.filter(n=>!isHeadlessNode(n)&&!isLightweightDom(n))
  const distServer=serve&&browserPending.some(usesHttp)?await startDistServer():undefined
  try{
    const serialPools=Boolean(process.env.CI)||availableParallelism()<=4
    if(serialPools){
      // 4-core CI runners oversubscribe SwiftShader when Node workers and DOM tabs run alongside WebGL.
      if(headlessPending.length)await pool(headlessPending,1,false,commit,undefined,'cpu')
      if(domPending.length)await pool(domPending,1,domPending.length>1,commit,undefined,'dom')
      if(browserPending.length)await pool(browserPending,jobs,browserPending.length>1,commit,distServer?.url,'scenario')
    }else{
      // Run WebGL scenarios, lightweight DOM-only mount tests (up to domLimit
      // parallel tabs on one shared Chrome server), and headless Node audits concurrently.
      await Promise.all([
        browserPending.length?pool(browserPending,jobs,browserPending.length>1,commit,distServer?.url,'scenario'):Promise.resolve(),
        domPending.length?pool(domPending,domLimit,domPending.length>1,commit,undefined,'dom'):Promise.resolve(),
        headlessPending.length?pool(headlessPending,1,false,commit,undefined,'cpu'):Promise.resolve(),
      ])
    }
    await pool(timed,1,false,commit,undefined,'measured')
  }finally{await distServer?.close()}
}catch(error){
  if(error.exitCode!==75)throw error
  console.error(error.message)
  process.exit(75)
}
const failed=results.filter(r=>r.status==='FAIL')
for(const r of failed){
  const tail=(await readFile(r.log,'utf8')).trim().split('\n').slice(-12).join('\n')
  console.log(`\n--- ${r.name} (exit ${r.code}) ---\n${tail}`)
}
const count=s=>results.filter(r=>r.status===s).length
console.log(`\n${count('pass')} pass, ${count('known')} known failures, ${count('fixed')} fixed, ${failed.length} unexpected failures`)
process.exitCode=failed.length?1:0
