// Runs Chrome checks listed in qa/scripts.json and tells expected failures from new ones.
//   pnpm qa                       list scripts and their flags
//   pnpm qa gate roads            run these (extra args after -- replace manifest args)
//   pnpm qa --affected [base]     scripts touched by changes since base (default origin/main)
//   pnpm qa --all | --failed      everything runnable | what failed in the last run
//   pnpm qa --known               the recorded known failures, to see which still fail and why
//   --jobs N  parallel Chrome runs (timing scripts always run alone, last)   --dry  only print the plan
// Logs go to dist/qa/<name>.log, the summary to dist/qa/summary.json. Exit 1 on an unexpected failure.
import {execFileSync,spawn} from 'node:child_process'
import {createWriteStream} from 'node:fs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {dirname,join,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {status as classify} from './failure.mjs'
import {build} from 'esbuild'
import {mentionsSource} from './browserSelection.mjs'
import {acquire,browserLimit} from './schedule.mjs'
import {chromeArgs,freshStandalone} from './harness.mjs'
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
// Do not claim multiple queue positions on a host with only one browser.
const requested=Number(option('--jobs')??(option('--affected')?browserLimit:1))
if(!Number.isSafeInteger(requested)||requested<1)throw Error('--jobs needs a positive integer')
const jobs=Math.min(requested,browserLimit)
const dry=flags.includes('--dry')
const named=flags.filter((f,i)=>!f.startsWith('--')&&!['--jobs','--affected'].includes(flags[i-1]))

function list(){
  for(const [name,e] of scripts){
    const tags=[e.timing&&'timing',e.smoke&&'smoke',e.manual&&'manual',e.args&&'args '+e.args.join(' ')].filter(Boolean).join(', ')
    console.log(name.padEnd(22),tags.padEnd(28),e.known?'known: '+e.known.reason:e.manual??'')
  }
}

// Files each script loads at import time (qa modules, JSON views, src it imports directly).
async function imports(name){
  const result=await build({entryPoints:[join(root,'qa',name+'.mjs')],bundle:true,write:false,metafile:true,platform:'node',format:'esm',packages:'external',logLevel:'silent'}).catch(()=>undefined)
  return Object.keys(result?.metafile.inputs??{}).map(p=>relative(root,resolve(root,p)))
}

const gameInputs=/^(src|assets|data)\/|^(index\.html|build\.mjs|cityPayload\.mjs|browserTarget\.mjs|inlineWorker\.mjs)$/
// Changed files since the merge base with `base`, plus uncommitted and untracked ones.
function changedFiles(base){
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).split('\n').filter(Boolean)
  const fork=git('merge-base',base,'HEAD')[0]
  return [...new Set([...git('diff','--name-only',fork),...git('ls-files','--others','--exclude-standard')])]
}

// A script is affected when a file it imports changed, or when a changed game
// source's file name (e.g. balconies for src/balconies.ts) appears in its code.
// Any game source change also runs the smoke scripts, which catch broken starts.
async function affected(base){
  const changed=changedFiles(base)
  const reasons=new Map()
  const add=(name,why)=>{if(!reasons.has(name))reasons.set(name,why)}
  const runnable=[...scripts].filter(([,e])=>!e.manual).map(([n])=>n)
  const graphs=new Map(await Promise.all(runnable.map(async n=>[n,new Set(await imports(n))])))
  const sources=new Map(await Promise.all(runnable.map(async n=>[n,await readFile(join(root,'qa',n+'.mjs'),'utf8')])))
  for(const file of changed){
    for(const n of runnable)if(graphs.get(n).has(file))add(n,'imports '+file)
    // Only src/ and data/ names are specific enough; build.mjs or index.html would match everything.
    if(!/^(src|data)\//.test(file))continue
    for(const n of runnable)if(mentionsSource(file,n,sources.get(n)))add(n,'checks '+file)
  }
  if(changed.some(f=>gameInputs.test(f)))for(const n of runnable)if(scripts.get(n).smoke)add(n,'smoke for game changes')
  console.log(`${changed.length} changed files since ${base}`)
  return reasons
}

function run(name,wsEndpoint){
  const entry=scripts.get(name)
  const out=join('dist/qa',name)
  const args=(extra??entry.args??[]).map(a=>a.replace('{out}',out).replace('{game}','dist/Zaporizhzhia.html'))
  const log=join(logs,name+'.log')
  const started=Date.now()
  return new Promise((resolveRun,reject)=>{
    const stream=createWriteStream(log)
    // The runner builds once up front; scripts then test exactly that file.
    const preload=entry.timing?['--import',join(root,'qa/timing.mjs')]:[]
    const env={...process.env,ZP_NO_REBUILD:'1',ZP_QA_TURNS:entry.turns?name:'',...(!entry.timing&&wsEndpoint&&!entry.turns?{ZP_QA_WS_ENDPOINT:wsEndpoint}:{})}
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

async function pool(names,size,sharedEndpoint){
  const results=[]
  const queue=[...names]
  const workers=await Promise.allSettled(Array.from({length:Math.min(size,queue.length)},async()=>{
    while(queue.length){
      const name=queue.shift()
      // Return capacity between scenarios so short probes in other worktrees
      // can run without waiting for this entire release plan.
      const entry=scripts.get(name)
      // A turn-based survey reacquires after closing Chrome. An outer
      // scenario slot here would make it queue behind itself.
      let release
      try{
        if(!entry.turns)release=await acquire(entry.timing?'measured':'scenario',name)
        results.push(await run(name,entry.turns?undefined:await sharedEndpoint?.()))
      }catch(error){queue.length=0;throw error}
      finally{release?.()}
    }
  }))
  // Drain any active sibling before releasing dist on an admission timeout.
  const failed=workers.find(w=>w.status==='rejected')
  if(failed)throw failed.reason
  return results
}

let plan
if(flags.includes('--all'))plan=new Map([...scripts].filter(([,e])=>!e.manual).map(([n])=>[n,'all']))
else if(flags.includes('--known'))plan=new Map([...scripts].filter(([,e])=>e.known&&!e.manual).map(([n,e])=>[n,'known: '+e.known.reason]))
else if(flags.includes('--failed')){
  const last=JSON.parse(await readFile(join(logs,'summary.json'),'utf8').catch(()=>'{"results":[]}'))
  plan=new Map(last.results.filter(r=>r.status==='FAIL').map(r=>[r.name,'failed last run']))
}else if(option('--affected')){
  const base=option('--affected')
  plan=await affected(base===true?'origin/main':base)
}else if(named.length)plan=new Map(named.map(n=>[n,'named']))
else{list();process.exit(0)}

const unknown=[...plan.keys()].filter(n=>!scripts.has(n))
if(unknown.length){console.error('Not in qa/scripts.json:',unknown.join(', '),'\nRun pnpm qa to list scripts.');process.exit(2)}
if(!plan.size){console.log('Nothing to run.');process.exit(0)}
// Start the longest surveys first so other workers can finish the short
// checks alongside them. Stable ties retain the requested order.
const regular=[...plan.keys()].filter(n=>!scripts.get(n).timing)
const timed=[...plan.keys()].filter(n=>scripts.get(n).timing)
if(requested>1)regular.sort((a,b)=>Number(!!scripts.get(b).long)-Number(!!scripts.get(a).long))
for(const n of [...regular,...timed])console.log(`  ${n.padEnd(22)} ${plan.get(n)}${scripts.get(n).manual?'  [manual: '+scripts.get(n).manual+']':''}`)
if(dry)process.exit(0)

let results
try{
  await acquire('tree','qa/run.mjs')
  await mkdir(logs,{recursive:true})
  await freshStandalone()
  // Launch only after a scenario owns a slot. Otherwise twelve queued
  // worktrees can start twelve browsers before any is allowed to run.
  let server
  async function sharedEndpoint(){
    server??=chromium.launchServer({channel:'chrome',headless:true,args:chromeArgs}).catch(()=>undefined)
    return (await server)?.wsEndpoint()
  }
  try{
    results=await pool(regular,jobs,regular.length>1?sharedEndpoint:undefined)
  }finally{await (await server)?.close()}
  results.push(...await pool(timed,1))
}catch(error){
  if(error.exitCode!==75)throw error
  console.error(error.message)
  process.exit(75)
}
await writeFile(join(logs,'summary.json'),JSON.stringify({at:new Date().toISOString(),results},null,1))
const failed=results.filter(r=>r.status==='FAIL')
for(const r of failed){
  const tail=(await readFile(r.log,'utf8')).trim().split('\n').slice(-12).join('\n')
  console.log(`\n--- ${r.name} (exit ${r.code}) ---\n${tail}`)
}
const count=s=>results.filter(r=>r.status===s).length
console.log(`\n${count('pass')} pass, ${count('known')} known failures, ${count('fixed')} fixed, ${failed.length} unexpected failures`)
process.exitCode=failed.length?1:0
