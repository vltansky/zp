// Runs one QA script on a base commit and on the working copy, then diffs
// what they printed and wrote, so a change in numbers or a new failure is
// told apart from one that was already on main.
//   pnpm qa:baseline roads                      base origin/main, manifest args (local)
//   pnpm qa:baseline --ci games                 side-by-side on GitHub Actions (0% local CPU)
//   pnpm qa:baseline --ci games,peerCrowd       multiple scripts in one 2-runner CI compare
//   pnpm qa:baseline --base HEAD~1 perf -- run --out {out}
//   pnpm qa:baseline --clean                    remove the base checkout
// The base checkout is kept in .qa-baseline and moved to the base
// commit on each run, so only the first run pays for the checkout and build.
import {signature} from './failure.mjs'
import {discoverWorkflowRun,watchWorkflowRun} from './ghWatch.mjs'
import {acquire} from './schedule.mjs'
import {execFileSync,spawn,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createWriteStream,existsSync} from 'node:fs'
import {mkdir,readdir,readFile,rm,symlink,writeFile} from 'node:fs/promises'
import {dirname,join,relative,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const tree=join(root,'.qa-baseline')
const git=(args,cwd=root)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim()
const argv=process.argv.slice(2)
const split=argv.indexOf('--')
const own=split<0?argv:argv.slice(0,split)
const extra=split<0?undefined:argv.slice(split+1)
const flag=name=>{const i=own.indexOf('--'+name);if(i<0)return;own.splice(i,1);return true}
const value=name=>{const i=own.indexOf('--'+name);if(i<0)return;return own.splice(i,2)[1]}

// Never force-checkout the parent worktree if the cache lost its .git file.
if(existsSync(tree)&&(!existsSync(join(tree,'.git'))||git(['rev-parse','--show-toplevel'],tree)!==tree||
    git(['rev-parse','--path-format=absolute','--git-common-dir'],tree)!==git(['rev-parse','--path-format=absolute','--git-common-dir'])||
    git(['branch','--show-current'],tree)||git(['status','--porcelain','--untracked-files=no'],tree)))
  throw Error('Check ownership and local changes in the baseline directory: '+tree)
if(flag('clean')){
  if(existsSync(tree))git(['worktree','remove','--force',tree])
  console.log('Removed '+relative(root,tree))
  process.exit(0)
}
const ref=value('base')??'origin/main'
const serial=flag('serial')
const ci=flag('ci')
const manifest=JSON.parse(await readFile(join(root,'qa/scripts.json'),'utf8'))

if(ci){
  if(extra?.length){console.error('qa:baseline --ci uses manifest args from qa/scripts.json; omit "-- args".');process.exit(2)}
  const names=[...new Set(own.flatMap(a=>a.split(',')).map(s=>s.trim()).filter(Boolean))]
  if(!names.length){console.error('Usage: pnpm qa:baseline --ci [--base ref] <script[,script2,...]>');process.exit(2)}
  for(const n of names){
    if(!manifest.scripts[n]){console.error(`Unknown script "${n}"; see pnpm qa for the list.`);process.exit(2)}
    if(manifest.scripts[n].timing){console.error(`"${n}" is a timing script and cannot be meaningfully compared on Linux SwiftShader; run locally.`);process.exit(2)}
  }
  const dirty=git(['status','--porcelain'])
  if(dirty){console.error('qa:baseline --ci: uncommitted changes would not be pushed. Commit first.');process.exit(2)}
  const baseSha=git(['rev-parse','--verify',ref+'^{commit}'])
  const headSha=git(['rev-parse','HEAD'])
  const short=headSha.slice(0,8)
  const branch=(git(['rev-parse','--abbrev-ref','HEAD'])||'head').replace(/^t3\//,'').replace(/[^a-zA-Z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,24)||'work'
  const remoteBranch=`qa-baseline/${branch}-${short}`
  let pushed=false,keepOnError=false
  const cleanup=()=>{
    if(!pushed||keepOnError)return
    pushed=false
    const res=spawnSync('git',['push','origin','--delete',remoteBranch],{cwd:root,stdio:'pipe',encoding:'utf8'})
    if(res.status===0)console.log(`qa:baseline --ci: deleted remote branch ${remoteBranch}`)
  }
  process.on('SIGINT',()=>{cleanup();process.exit(130)})
  process.on('SIGTERM',()=>{cleanup();process.exit(143)})
  try{
    console.log(`qa:baseline --ci: comparing ${names.join(', ')} on ${ref} (${baseSha.slice(0,9)}) vs HEAD (${short})`)
    execFileSync('git',['push','--force','origin',`HEAD:refs/heads/${remoteBranch}`],{cwd:root,stdio:'inherit'})
    pushed=true
    const dispatched=spawnSync('gh',['workflow','run','qa-baseline.yml','--ref',remoteBranch,'-f',`base=${baseSha}`,'-f',`scripts=${names.join(' ')}`],{cwd:root,encoding:'utf8'})
    if(dispatched.stdout)process.stdout.write(dispatched.stdout)
    if(dispatched.stderr)process.stderr.write(dispatched.stderr)
    if(dispatched.status!==0)process.exit(dispatched.status??1)
    const {run,keepBranch,error}=await discoverWorkflowRun({
      workflow:'qa-baseline.yml',remoteBranch,sha:headSha,cwd:root,prefix:'qa:baseline --ci',
      initialOutput:`${dispatched.stdout||''}\n${dispatched.stderr||''}`,
    })
    if(!run){
      if(keepBranch){
        keepOnError=true
        console.error(`qa:baseline --ci: GitHub API rate-limited; kept origin/${remoteBranch} so the started run can finish.`)
      }else{
        console.error(`qa:baseline --ci: workflow qa-baseline.yml did not appear${error?`: ${error.split('\n')[0]}`:''}.`)
      }
      process.exit(1)
    }
    console.log(`qa:baseline --ci: watching run ${run.databaseId} (${run.url})`)
    const {rateLimited}=await watchWorkflowRun(run.databaseId,{cwd:root,prefix:'qa:baseline --ci',exitStatus:false,intervalSec:30})
    if(rateLimited){
      keepOnError=true
      console.error(`qa:baseline --ci: gh run watch hit rate limit (${run.url}); kept origin/${remoteBranch}.`)
      process.exit(1)
    }
    const outDir=join(root,'dist/qa/baseline',`ci-${run.databaseId}`)
    await rm(outDir,{recursive:true,force:true})
    await mkdir(outDir,{recursive:true})
    let exitCode=0
    for(const n of names){
      const sideDirs={}
      for(const side of ['base','head']){
        const sideDir=join(outDir,side,n)
        await mkdir(sideDir,{recursive:true})
        sideDirs[side]=sideDir
        const dl=spawnSync('gh',['run','download',String(run.databaseId),'-n',`baseline-${side}-${n}`,'-D',sideDir],{cwd:root,stdio:'pipe',encoding:'utf8'})
        if(dl.status!==0){
          // Backward compatibility with older runs that uploaded one artifact per side.
          spawnSync('gh',['run','download',String(run.databaseId),'-n',`baseline-${side}`,'-D',sideDir],{cwd:root,stdio:'pipe',encoding:'utf8'})
        }
      }
      const readSummary=async dir=>{
        const p=join(dir,'summary.json')
        return existsSync(p)?JSON.parse(await readFile(p,'utf8')):{results:[]}
      }
      const findResult=(sum,name)=>Array.isArray(sum.results)?sum.results.find(r=>r.name===name):undefined
      const [baseSum,headSum]=await Promise.all([readSummary(sideDirs.base),readSummary(sideDirs.head)])
      const baseRes=findResult(baseSum,n)
      const headRes=findResult(headSum,n)
      const baseOk=baseRes?.status==='pass'
      const headOk=headRes?.status==='pass'
      const baseLogPath=join(sideDirs.base,`${n}.log`),headLogPath=join(sideDirs.head,`${n}.log`)
      const baseLog=existsSync(baseLogPath)?await readFile(baseLogPath,'utf8'):''
      const headLog=existsSync(headLogPath)?await readFile(headLogPath,'utf8'):''
      console.log(`\n=== ${n} ===`)
      console.log(`base  ${baseRes?.status??'missing'}  ${baseRes?.seconds??0}s  ${relative(root,baseLogPath)}`)
      console.log(`head  ${headRes?.status??'missing'}  ${headRes?.seconds??0}s  ${relative(root,headLogPath)}`)
      if(!baseOk&&!headOk){
        const a=signature(baseLog,'/home/runner/work/zp/zp'),b=signature(headLog,'/home/runner/work/zp/zp')
        if(a&&a===b)console.log(`Same failure on ${baseSha.slice(0,9)} and HEAD (pre-existing on ${ref}).`)
        else{
          console.error('Inconclusive: both failed with different errors (or timed out); inspect the downloaded logs.')
          exitCode=Math.max(exitCode,2)
        }
      }else if(baseOk&&!headOk){
        console.error(`Regression: passes on ${ref} (${baseSha.slice(0,9)}), fails on HEAD.`)
        exitCode=Math.max(exitCode,1)
      }else if(!baseOk&&headOk){
        console.log(`Fixed: fails on ${ref} (${baseSha.slice(0,9)}), passes on HEAD.`)
      }else{
        console.log('Both pass.')
      }
    }
    process.exitCode=exitCode
  }finally{cleanup()}
  process.exit(process.exitCode??0)
}

const [name]=own
if(own.length>1)throw Error('Pass script arguments after --')
const entry=manifest.scripts[name]
if(!entry){console.error(`Usage: node qa/baseline.mjs [--ci] [--base ref] [--serial] <script> [-- args]\nUnknown script "${name??''}"; see pnpm qa for the list.`);process.exit(2)}

// Non-timing baselines only need exclusive browser access and this tree's dist/,
// leaving cpu/build/test slots open for other worktrees.
let treeLock,slotLock
try{
  treeLock=await acquire('tree','baseline.mjs')
  slotLock=await acquire(entry.timing?'exclusive':'guard','baseline:'+name)
}catch(e){
  treeLock?.()
  if(e?.exitCode!==75)throw e
  console.error(e.message)
  process.exit(75)
}

let sha,runs
try{
sha=git(['rev-parse','--verify',ref+'^{commit}'])
if(!existsSync(tree)){
  git(['worktree','add','--detach',tree,sha])
  // Same dependencies as here; a lockfile change between the two is reported below.
  await symlink(join(root,'node_modules'),join(tree,'node_modules'))
}else git(['checkout','--detach','--force',sha],tree)
try{git(['diff','--quiet',sha,'--','pnpm-lock.yaml'])}catch{console.log('pnpm-lock.yaml differs from base; the base uses this node_modules')}
if(!existsSync(join(tree,'qa',name+'.mjs'))){console.error(`qa/${name}.mjs is not on ${ref}; nothing to compare.`);process.exit(2)}

// Some probes hash the HTML before opening Chrome. Prepare both bundles
// with their own revision's build inputs before measuring either side.
for(const cwd of [tree,root]){
  const harness=await import(pathToFileURL(join(cwd,'qa/harness.mjs')).href)
  await harness.freshStandalone()
}

const out=join('dist/qa/baseline',name)
await mkdir(join(root,out),{recursive:true})
const args=(extra??entry.args??[]).map(a=>a.replace('{out}',join('dist/qa',name)).replace('{game}','dist/Zaporizhzhia.html'))

function run(label,cwd){
  const log=join(root,out,label+'.log')
  const started=Date.now()
  return new Promise(done=>{
    const stream=createWriteStream(log)
    const preload=entry.timing?['--import',join(root,'qa/timing.mjs')]:[]
    const child=spawn(process.execPath,[...preload,join('qa',name+'.mjs'),...args],{cwd,stdio:['ignore','pipe','pipe']})
    child.stdout.pipe(stream,{end:false})
    child.stderr.pipe(stream,{end:false})
    // Surface contention while the child is waiting, before its log is complete.
    if(entry.timing)child.stderr.on('data',chunk=>{
      for(const line of String(chunk).split('\n'))if(line.startsWith('qa/timing: waiting'))console.error(line)
    })
    child.on('close',async code=>{
      await new Promise(r=>stream.end(r))
      done({label,code,seconds:Math.round((Date.now()-started)/1000),log,dir:join(cwd,'dist/qa',name)})
    })
  })
}

// Timing scripts share one GPU, so they run one after the other.
console.log(`${name}: ${ref} (${sha.slice(0,9)}) vs working copy`)
runs=serial||entry.timing
  ?[await run('base',tree),await run('head',root)]
  :await Promise.all([run('base',tree),run('head',root)])
}finally{slotLock?.();treeLock?.()}
for(const r of runs)console.log(`${r.label.padEnd(5)} exit ${r.code}  ${String(r.seconds).padStart(4)}s  ${relative(root,r.log)}`)

async function files(dir){
  const found=new Map()
  async function walk(d){
    for(const e of await readdir(d,{withFileTypes:true}).catch(()=>[])){
      const p=join(d,e.name)
      if(e.isDirectory())await walk(p)
      else found.set(relative(dir,p),createHash('sha256').update(await readFile(p)).digest('hex'))
    }
  }
  await walk(dir)
  return found
}
const [before,after]=await Promise.all(runs.map(r=>files(r.dir)))
const changed=[...new Set([...before.keys(),...after.keys()])].sort().filter(f=>before.get(f)!==after.get(f))
if(before.size||after.size){
  console.log(`\nOutput files: ${changed.length} of ${new Set([...before.keys(),...after.keys()]).size} differ`)
  for(const f of changed)console.log(`  ${!before.has(f)?'new    ':!after.has(f)?'gone   ':'changed'} ${f}`)
  if(changed.length)console.log(`  base: ${relative(root,runs[0].dir)}\n  head: ${relative(root,runs[1].dir)}`)
}

// Harness status lines (rebuilds, server starts) differ by setup, not by result.
const compared=await Promise.all(runs.map(async r=>{
  const path=r.log.replace(/\.log$/,'.cmp')
  await writeFile(path,(await readFile(r.log,'utf8')).split('\n').filter(l=>!/^qa\/(harness|servers):/.test(l)).join('\n'))
  return path
}))
// Word diff keeps a changed number on its own line, next to the label it belongs to.
const diff=spawn('git',['diff','--no-index','--word-diff=plain','--unified=1',...compared],{cwd:root,stdio:['ignore','pipe','inherit']})
let text=''
for await(const chunk of diff.stdout)text+=chunk
const body=text.split('\n').filter(l=>!/^(diff |index |--- |\+\+\+ )/.test(l)).join('\n').trim()
console.log(body?'\nOutput diff (base [-..-], head {+..+}):\n'+body:'\nPrinted output is identical.')
const [base,head]=runs.map(r=>r.code===0)
if(!base&&!head){
  const [a,b]=await Promise.all(compared.map(async(path,i)=>signature(await readFile(path,'utf8'),i?root:tree)))
  if(a&&a===b&&runs[0].code===1&&runs[1].code===1)console.log('Same failure on '+sha+' and working copy.')
  else{
    console.error('Inconclusive: both failed, inspect the two logs before attributing the failure.')
    process.exitCode=2
  }
}else{
  console.log(base&&head?'Both pass.':base?'Regression: passes on '+ref+', fails here.':'Fixed: fails on '+ref+', passes here.')
  if(!head)process.exitCode=1
}
