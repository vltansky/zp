import {appendFileSync,globSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {availableParallelism,loadavg,tmpdir} from 'node:os'
import {join,relative} from 'node:path'
import {run} from 'node:test'
import {spec} from 'node:test/reporters'
import {pipeline} from 'node:stream/promises'
import {execFileSync,spawnSync} from 'node:child_process'
import {changedFiles,importGraph,nearest,selectSpecs} from './affectedSpecs.mjs'
import {bench,cacheable,recordPasses,stillPassing,treeId} from './passes.mjs'
import {quietReport} from './quietReport.mjs'
import {done,partition} from './specGroups.mjs'

const nearby=12
const all=()=>globSync('qa/*.spec.ts').sort()
// Durations of the last runs put slow files first. They only change the order.
const timings='node_modules/.cache/zp-spec-ms.json'
function lastTimings(){try{return JSON.parse(readFileSync(timings,'utf8'))}catch{return {}}}

// A pooled process meets each large function with one city after another. V8
// compiled some of them twenty times over, which took a third of the run. Wait
// for settled types and leave the giants (30 KB and more) to the baseline code.
const engine=['--invocation-count-for-turbofan=20000','--minimum-invocations-after-ic-update=5000',
  '--max-optimized-bytecode-size=12000','--concurrent-turbofan-max-threads=1',
  // Worlds and meshes are short-lived bulk. A larger nursery spares copying them.
  '--max-semi-space-size=128']

// Files that share a process must not notice each other. Any order has to pass.
function shuffle(list,seed){
  let n=seed>>>0||1
  for(let i=list.length-1;i>0;i--){
    n=n*48271%2147483647
    const k=n%(i+1);[list[i],list[k]]=[list[k],list[i]]
  }
}

async function execute(selected,verbose,first,finished,seed){
  const ms=lastTimings(),{queues,isolated}=partition(selected,ms)
  // Files next to the edit jump the queue: they fail most often.
  const early=f=>first.includes(f)?0:1
  for(const q of queues)q.files.sort((a,b)=>early(a)-early(b))
  queues.sort((a,b)=>Math.min(...a.files.map(early))-Math.min(...b.files.map(early)))
  isolated.sort((a,b)=>early(a)-early(b))
  if(seed!==undefined)for(const list of [queues,...queues.map(q=>q.files)])shuffle(list,seed)
  const pooled=queues.flatMap(q=>q.files)
  // Packed city fixtures are memory-heavy, and 12+ core hosts may run two cpu
  // slots concurrently; cap per-slot workers so two suites leave Chrome/UI headroom.
  const cores=availableParallelism()
  const perSlot=cores>=12?Math.min(4,Math.max(3,Math.floor(cores/3))):Math.min(6,Math.max(4,Math.floor(cores/2)))
  const defaultCap=loadavg()[0]>=cores*0.85?(cores>=12?2:3):perSlot
  const cap=Number(process.env.ZP_TEST_JOBS)||defaultCap
  const jobs=Math.min(cap,cores)
  const files=[...isolated,...Array(Math.min(jobs,pooled.length)).fill('qa/pool.suite.mjs')]
  // Node invalidates compiled modules when source or runtime changes. Workers still get fresh state.
  process.env.NODE_COMPILE_CACHE??='node_modules/.cache/node-tests'
  // Pack once per invocation. A private directory keeps simultaneous worktrees
  // independent and the reporter waits for all readers before cleanup.
  const dir=mkdtempSync(join(tmpdir(),'zp-specs-'))
  try{
    const claims=join(dir,'claims')
    mkdirSync(claims)
    process.env.ZP_TEST_POOL=join(dir,'pool.json')
    writeFileSync(process.env.ZP_TEST_POOL,JSON.stringify({dir:claims,queues}))
    // Small selections can read directly without paying for a city they may never use.
    const packedQueue=queues.find(q=>q.name==='packed')
    if((packedQueue?.files.length??0)>1||isolated.filter(file=>/packed(?:City|World)\b/.test(readFileSync(file,'utf8'))).length>1){
      const {cityJson}=await import('./sharedPayload.ts')
      cityJson()
    }
    const tests=run({files,concurrency:jobs,execArgv:engine})
    tests.on('test:fail',()=>{process.exitCode=1})
    const spent={}
    for(const type of ['pass','fail'])tests.on('test:'+type,({file,name,nesting,skip,todo,details})=>{
      file=relative('.',file??'')
      if(!nesting)spent[file]=(spent[file]??0)+details.duration_ms
      if(process.env.ZP_TEST_LOG&&!name.startsWith(done))appendFileSync(process.env.ZP_TEST_LOG,
        JSON.stringify([type,file,nesting,name,Math.round(details.duration_ms),skip,todo])+'\n')
    })
    const report=quietReport(tests,verbose?()=>{}:console.log,file=>finished(relative('.',file)))
    if(verbose)await pipeline(tests,new spec(),process.stdout,{end:false})
    else{for await(const event of tests)void event}
    report.close()
    const local=set=>new Set([...set].filter(Boolean).map(file=>relative('.',file)))
    const ran=local(report.ran),failed=local(report.failed),complete=local(report.complete)
    // A shared process that died took the files it had not reported with it.
    const lost=pooled.filter(file=>!complete.has(file)&&!failed.has(file))
    if(lost.length){
      process.exitCode=1
      console.log('Never finished, the shared process ended early:\n  '+lost.join('\n  '))
    }
    for(const file of lost)failed.add(file)
    for(const file of Object.keys(spent))if(!selected.includes(file))delete spent[file]
    mkdirSync('node_modules/.cache',{recursive:true})
    writeFileSync(timings,JSON.stringify({...ms,...spent}))
    const bad=selected.filter(file=>failed.has(file))
    return {passed:selected.filter(file=>ran.has(file)&&!bad.includes(file)),failed:bad}
  }finally{rmSync(dir,{recursive:true,force:true})}
}

if(import.meta.main){
  const flags=new Set(process.argv.slice(2).filter(arg=>/^--(?:audit|dry|fresh|near|verbose|shuffle=\d+|shard=\d+\/\d+)$/.test(arg)))
  const order=[...flags].find(arg=>arg.startsWith('--shuffle='))
  const shardFlag=[...flags].find(arg=>arg.startsWith('--shard='))
  const shard=shardFlag?shardFlag.slice('--shard='.length).split('/').map(Number):null
  if(shard&&(shard[0]<1||shard[1]<1||shard[0]>shard[1]))throw Error(`Invalid --shard=${shard.join('/')} (expected 1..N/N)`)
  const args=process.argv.slice(2).filter(arg=>!flags.has(arg))
  const [option,base='origin/main']=args
  if(args.length&&(option!=='--affected'||args.length>2||base.startsWith('-')))throw Error('Usage: pnpm test [--affected [base]] [--fresh] [--near] [--verbose] [--audit] [--shuffle=<seed>] [--shard=i/n] [--dry]')
  // Checks after every file that it left the shared worlds as they were.
  if(flags.has('--audit'))process.env.ZP_TEST_AUDIT='1'
  const specs=all(),graph=importGraph(),tree=treeId(),changed=option?changedFiles(base):[]
  const plan=option?await selectSpecs(specs,changed,graph):{files:specs,bench:true}
  // The full suite always runs. An affected run leaves out what already passed on the same inputs.
  const wanted=[...plan.files,...(plan.bench?[bench]:[])]
  const {good,since}=option&&!flags.has('--fresh')?await stillPassing(wanted.filter(f=>cacheable(f)),specs,tree,graph):{good:new Set()}
  const todo=plan.files.filter(f=>!good.has(f))
  const close=option&&todo.length?(await nearest(specs,since??changed,graph)).filter(f=>todo.includes(f)):[]
  // A quick look while editing. The rest still has to pass before a push.
  const near=flags.has('--near')&&todo.length>nearby
  const baseFiles=near?[...new Set([...close,...todo])].slice(0,nearby):todo
  const files=shard?baseFiles.filter((_,idx)=>idx%shard[1]===shard[0]-1):baseFiles
  const timed=plan.bench&&!good.has(bench)&&!near&&(!shard||shard[0]===1)
  console.log(`Selected ${plan.files.length}/${specs.length} specs${plan.bench?' + gapAudit':''}${plan.reason?' (full suite: '+plan.reason+')':''}`
    +(shard?` [shard ${shard[0]}/${shard[1]}: ${files.length} files]`:'')
    +(good.size?`, ${good.size} already passed with these inputs, running ${files.length}${timed?' + gapAudit':''}`:'')
    +(near?`. Only the ${files.length} closest run now, ${todo.length-files.length} are left for a run without --near`:''))
  if(flags.has('--dry')){
    for(const file of files)console.log(file)
  }else{
    const verbose=flags.has('--verbose')||!!process.env.CI,passed=[...good]
    // Save as files finish: a run stopped halfway keeps what it has proved.
    // If unrelated files were edited mid-run, still record every passing spec
    // whose inputs did not change between the start tree and now.
    let saved=Date.now()
    const remember=async failed=>{
      saved=Date.now()
      const now=treeId()
      const cacheablePassed=passed.filter(f=>cacheable(f))
      if(now===tree){
        recordPasses(tree,cacheablePassed,{failed})
        return true
      }
      try{
        const edited=execFileSync('git',['diff','--no-renames','--name-only','-z',tree,now],{encoding:'utf8',maxBuffer:1<<26}).split('\0').filter(Boolean)
        const touched=await selectSpecs(specs,edited,graph)
        const dirty=new Set(touched.files)
        if(touched.bench)dirty.add(bench)
        const safe=cacheablePassed.filter(f=>!dirty.has(f))
        if(safe.length)recordPasses(tree,safe,{failed})
        return false
      }catch{return false}
    }
    // Only this timed audit needs the CPU before any other tests start.
    if(timed){
      const result=spawnSync(process.execPath,['--test',bench],verbose?{stdio:'inherit'}:{encoding:'utf8'})
      if(result.error)throw result.error
      if(result.status!==0){if(!verbose)console.log(result.stdout+result.stderr);process.exit(result.status??1)}
      passed.push(bench)
    }
    let failed=[]
    if(files.length){
      const result=await execute(files,verbose,close.slice(0,nearby),file=>{
        if(!files.includes(file))return
        passed.push(file)
        if(Date.now()-saved>5000)void remember()
      },order&&Number(order.split('=')[1]))
      passed.push(...result.passed)
      failed=result.failed
    }
    // Editing during the run leaves it unclear which version edited specs read;
    // unaffected passes are still saved under the starting tree.
    if(!await remember(failed))console.log('Files changed during the run; only unaffected passes were remembered.')
  }
}
