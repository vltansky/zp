// Offloads branch QA (build, specs, sharded Chrome scenarios, mobile, guard) to
// free GitHub Actions runners so the local Mac stays idle.
//   pnpm qa:ci [--sweeps] [--dry] [--no-watch] [--keep] [--base <ref>]
//              [--scripts a,b,c|none] [--guard auto|smoke|full] [--mobile auto|on|off]
//              [--reason "why this risk scope is sufficient"]
import {execFileSync,spawnSync} from 'node:child_process'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {buildCiPlan,liveMachineState,recommendExecution} from './ciShard.mjs'
import {discoverWorkflowRun,watchWorkflowRun} from './ghWatch.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const argv=process.argv.slice(2)
if(argv.includes('--help')||argv.includes('-h')){
  console.log(
    'Usage: pnpm qa:ci [--auto] [--sweeps] [--dry] [--no-watch] [--keep] [--base <ref>]\n'
    +'                  [--scripts a,b,c|none] [--guard auto|smoke|full] [--mobile auto|on|off]\n'
    +'                  [--reason "why this risk scope is sufficient"]'
  )
  process.exit(0)
}

function readFlag(name){
  for(let i=0;i<argv.length;i++){
    if(argv[i]===name)return argv[i+1]??''
    if(argv[i].startsWith(name+'='))return argv[i].slice(name.length+1)
  }
  return undefined
}

const autoRoute=argv.includes('--auto')
const includeSweeps=argv.includes('--sweeps')
const dry=argv.includes('--dry')
const noWatch=argv.includes('--no-watch')
const keep=argv.includes('--keep')
const base=readFlag('--base')||'origin/main'
const scriptsOverride=readFlag('--scripts')
const guardOverride=readFlag('--guard')||'auto'
const mobileOverride=readFlag('--mobile')||'auto'
const reason=(readFlag('--reason')||'').trim()

const narrowsScope=scriptsOverride!==undefined||guardOverride==='smoke'||mobileOverride==='off'
if(narrowsScope&&!reason){
  console.error('qa:ci: narrowing scope (--scripts / --guard smoke / --mobile off) requires --reason "why this covers the diff"')
  process.exit(2)
}

const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
const dirty=git('status','--porcelain')
if(dirty&&!dry){
  console.error('qa:ci: uncommitted changes in working tree would not be pushed. Commit first, or pass --dry to preview.')
  process.exit(2)
}

const sha=git('rev-parse','HEAD')
const short=sha.slice(0,8)
const branch=(git('rev-parse','--abbrev-ref','HEAD')||'head').replace(/^t3\//,'').replace(/[^a-zA-Z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,28)||'work'

const plan=await buildCiPlan({base,maxShards:10,includeSweeps,scriptsOverride,guardOverride,mobileOverride,reason})
const route=recommendExecution({...plan,...liveMachineState()})
// Scoped runs dispatch explicitly via workflow_dispatch on qa-scoped/* so push on qa/**
// does not double-trigger a second un-scoped run.
const useDispatch=plan.scoped||base!=='origin/main'
const remoteBranch=useDispatch
  ?`qa-scoped/${branch}-${short}`
  :`qa/${branch}-${short}${includeSweeps?'-sweeps':''}`

const runners=plan.specShards.length+plan.guardParts.length+(plan.runMobile?4:0)+plan.shards.length
console.log(
  `qa:ci: ${plan.tier} (${plan.changedCount} changed files) -> `
  +`${plan.specCount} specs (${plan.specShards.length} shard${plan.specShards.length===1?'':'s'}), `
  +`${plan.scriptCount} browser scripts (${plan.shards.length} shard${plan.shards.length===1?'':'s'}), `
  +`guard=${plan.guardMode} (${plan.guardParts.length}), mobile=${plan.runMobile} (~${runners} peak runners)`
)
console.log(`qa:ci: route=${route.target} (${route.reason})`)
if(plan.scoped&&plan.reason)console.log(`qa:ci: agent scope reason: ${plan.reason}`)
if(plan.skippedSweeps.length)console.log(`qa:ci: skipping ${plan.skippedSweeps.length} city-wide sweeps (pass --sweeps to include): ${plan.skippedSweeps.join(', ')}`)
if(plan.skippedTiming.length)console.log(`qa:ci: timing scripts stay local (not run on Linux SwiftShader): ${plan.skippedTiming.join(', ')}`)
if(autoRoute&&route.target==='local'){
  if(dry){
    console.log('qa:ci: --auto dry run — would run locally instead of offloading to CI')
    process.exit(0)
  }
  console.log('qa:ci: --auto chose local execution (faster than CI on idle host)')
  if(plan.runSpecs){
    const r=spawnSync('pnpm',['check','--affected',base],{cwd:root,stdio:'inherit'})
    if(r.status!==0)process.exit(r.status??1)
  }
  const names=plan.shards.flatMap(s=>s.names.split(' ').filter(Boolean))
  if(names.length){
    const r=spawnSync('pnpm',['qa',...names],{cwd:root,stdio:'inherit'})
    if(r.status!==0)process.exit(r.status??1)
  }
  process.exit(0)
}
if(dry){
  console.log(`qa:ci: dry run — would push ${short} to origin/${remoteBranch}${useDispatch?' and dispatch qa-branch.yml':''}`)
  process.exit(0)
}
if(plan.tier==='T0'&&!plan.hasShards&&!plan.runSpecs&&!plan.runGuard&&!plan.runMobile){
  console.log('qa:ci: nothing to offload for T0; run local quick check instead.')
  process.exit(0)
}

let pushed=false,keepOnError=false
function cleanup(){
  if(!pushed||keep||noWatch||keepOnError)return
  pushed=false
  const res=spawnSync('git',['push','origin','--delete',remoteBranch],{cwd:root,stdio:'pipe',encoding:'utf8'})
  if(res.status===0)console.log(`qa:ci: deleted remote branch ${remoteBranch}`)
  else console.error(`qa:ci: could not delete ${remoteBranch}: ${(res.stderr||'').trim()}`)
}
process.on('SIGINT',()=>{cleanup();process.exit(130)})
process.on('SIGTERM',()=>{cleanup();process.exit(143)})

try{
  console.log(`qa:ci: pushing ${short} -> origin/${remoteBranch}`)
  execFileSync('git',['push','--force','origin',`HEAD:refs/heads/${remoteBranch}`],{cwd:root,stdio:'inherit'})
  pushed=true

  let dispatchOutput=''
  if(useDispatch){
    const dispatchArgs=[
      'workflow','run','qa-branch.yml','--ref',remoteBranch,
      '-f',`base=${base}`,
      '-f',`include_sweeps=${includeSweeps?'true':'false'}`,
      '-f',`scripts=${scriptsOverride??''}`,
      '-f',`guard=${guardOverride}`,
      '-f',`mobile=${mobileOverride}`,
      '-f',`reason=${reason}`,
    ]
    console.log(`qa:ci: dispatching qa-branch.yml on ${remoteBranch}`)
    const dispatched=spawnSync('gh',dispatchArgs,{cwd:root,encoding:'utf8'})
    if(dispatched.stdout)process.stdout.write(dispatched.stdout)
    if(dispatched.stderr)process.stderr.write(dispatched.stderr)
    if(dispatched.status!==0)process.exit(dispatched.status??1)
    dispatchOutput=`${dispatched.stdout||''}\n${dispatched.stderr||''}`
  }

  const {run,keepBranch,error}=await discoverWorkflowRun({
    workflow:'qa-branch.yml',remoteBranch,sha,cwd:root,prefix:'qa:ci',initialOutput:dispatchOutput,
  })
  if(!run){
    if(keepBranch){
      keepOnError=true
      console.error(`qa:ci: GitHub API rate-limited while locating run for ${short}. Kept origin/${remoteBranch} so any started run is not disrupted.`)
    }else{
      console.error(`qa:ci: workflow qa-branch.yml did not appear for ${short}${error?`: ${error.split('\n')[0]}`:''}. Check GitHub Actions.`)
    }
    process.exitCode=1
  }else{
    console.log(`qa:ci: watching run ${run.databaseId} (${run.url})`)
    if(noWatch){
      console.log(`qa:ci: --no-watch set; delete origin/${remoteBranch} after it finishes.`)
      process.exit(0)
    }
    const {code,rateLimited}=await watchWorkflowRun(run.databaseId,{cwd:root,prefix:'qa:ci',exitStatus:true,intervalSec:30})
    if(rateLimited){
      keepOnError=true
      console.error(`qa:ci: gh run watch stopped due to GitHub API rate limit (${run.url}). Kept origin/${remoteBranch}; check run status manually and delete the branch afterward.`)
      process.exitCode=1
    }else if(code!==0){
      console.error(`\nqa:ci: FAILED (${run.url}) — tail of failed logs:`)
      const logs=spawnSync('gh',['run','view',String(run.databaseId),'--log-failed'],{cwd:root,encoding:'utf8',maxBuffer:1<<24})
      const lines=(logs.stdout||logs.stderr||'').trim().split('\n')
      console.error(lines.slice(-120).join('\n'))
      // Check latest completed qa-sweeps.yml on main so agents spot pre-existing
      // main failures immediately instead of repeating redundant local baselines.
      try{
        const thisJobs=JSON.parse(execFileSync('gh',['run','view',String(run.databaseId),'--json','jobs'],{cwd:root,encoding:'utf8'})).jobs??[]
        const failedJobs=thisJobs.filter(j=>j.conclusion==='failure').map(j=>j.name)
        const mainRuns=JSON.parse(execFileSync('gh',['run','list','--workflow','qa-sweeps.yml','--branch','main','--status','completed','--limit','1','--json','databaseId,url,conclusion'],{cwd:root,encoding:'utf8'}))
        if(mainRuns[0]?.conclusion==='failure'){
          const mainJobs=JSON.parse(execFileSync('gh',['run','view',String(mainRuns[0].databaseId),'--json','jobs'],{cwd:root,encoding:'utf8'})).jobs??[]
          const mainFailed=new Set(mainJobs.filter(j=>j.conclusion==='failure').map(j=>j.name))
          const overlap=failedJobs.filter(name=>mainFailed.has(name))
          if(overlap.length){
            console.error(`\nqa:ci: NOTE — these jobs also failed on latest main sweep (${mainRuns[0].url}): ${overlap.join(', ')}`)
          }
        }
        if(failedJobs.some(name=>name.startsWith('Browser shard'))){
          console.error('qa:ci: To check if a failing browser script is pre-existing on main (0% local CPU): pnpm qa:baseline --ci <script>')
        }
      }catch{}
      process.exitCode=code
    }else{
      console.log(`qa:ci: PASS (${run.url})`)
    }
  }
}finally{
  cleanup()
}
