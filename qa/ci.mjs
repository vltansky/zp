// Offloads branch QA (build, specs, sharded Chrome scenarios, mobile, guard) to
// free GitHub Actions runners so the local Mac stays idle.
//   pnpm qa:ci [--sweeps] [--dry] [--no-watch] [--keep] [--base <ref>]
import {execFileSync,spawn,spawnSync} from 'node:child_process'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import {buildCiPlan} from './ciShard.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const argv=process.argv.slice(2)
if(argv.includes('--help')||argv.includes('-h')){
  console.log('Usage: pnpm qa:ci [--sweeps] [--dry] [--no-watch] [--keep] [--base <ref>]')
  process.exit(0)
}
const includeSweeps=argv.includes('--sweeps')
const dry=argv.includes('--dry')
const noWatch=argv.includes('--no-watch')
const keep=argv.includes('--keep')
const baseIdx=argv.indexOf('--base')
const base=baseIdx>=0?argv[baseIdx+1]:'origin/main'

const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
const dirty=git('status','--porcelain')
if(dirty&&!dry){
  console.error('qa:ci: uncommitted changes in working tree would not be pushed. Commit first, or pass --dry to preview.')
  process.exit(2)
}

const sha=git('rev-parse','HEAD')
const short=sha.slice(0,8)
const branch=(git('rev-parse','--abbrev-ref','HEAD')||'head').replace(/^t3\//,'').replace(/[^a-zA-Z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,28)||'work'
const remoteBranch=`qa/${branch}-${short}${includeSweeps?'-sweeps':''}`

const plan=await buildCiPlan({base,maxShards:10,includeSweeps})
console.log(`qa:ci: ${plan.tier} (${plan.changedCount} changed files) -> ${plan.specCount} specs, ${plan.scriptCount} browser scripts in ${plan.shards.length} shards, mobile=${plan.runMobile}, guard=${plan.runGuard}`)
if(plan.skippedSweeps.length)console.log(`qa:ci: skipping ${plan.skippedSweeps.length} city-wide sweeps (pass --sweeps to include): ${plan.skippedSweeps.join(', ')}`)
if(plan.skippedTiming.length)console.log(`qa:ci: timing scripts stay local (not run on Linux SwiftShader): ${plan.skippedTiming.join(', ')}`)
if(dry){
  console.log(`qa:ci: dry run — would push ${short} to origin/${remoteBranch}`)
  process.exit(0)
}
if(plan.tier==='T0'&&!plan.hasShards&&!plan.runSpecs){
  console.log('qa:ci: nothing to offload for T0; run local quick check instead.')
  process.exit(0)
}

let pushed=false
function cleanup(){
  if(!pushed||keep||noWatch)return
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

  let run
  const deadline=Date.now()+60_000
  while(Date.now()<deadline){
    const raw=spawnSync('gh',['run','list','--workflow','qa-branch.yml','--commit',sha,'--json','databaseId,status,conclusion,url,headBranch','--limit','5'],{cwd:root,encoding:'utf8'})
    if(raw.status===0&&raw.stdout.trim()){
      const list=JSON.parse(raw.stdout)
      run=list.find(r=>r.headBranch===remoteBranch)??list[0]
      if(run)break
    }
    await sleep(3000)
  }
  if(!run){
    console.error(`qa:ci: workflow qa-branch.yml did not appear within 60s for ${short}. Check GitHub Actions.`)
    process.exitCode=1
  }else{
    console.log(`qa:ci: watching run ${run.databaseId} (${run.url})`)
    if(noWatch){
      console.log(`qa:ci: --no-watch set; delete origin/${remoteBranch} after it finishes.`)
      process.exit(0)
    }
    const code=await new Promise((resolveExit,reject)=>{
      const child=spawn('gh',['run','watch',String(run.databaseId),'--exit-status','--interval','10'],{cwd:root,stdio:'inherit'})
      child.once('error',reject)
      child.once('exit',c=>resolveExit(c??1))
    })
    if(code!==0){
      console.error(`\nqa:ci: FAILED (${run.url}) — tail of failed logs:`)
      const logs=spawnSync('gh',['run','view',String(run.databaseId),'--log-failed'],{cwd:root,encoding:'utf8',maxBuffer:1<<24})
      const lines=(logs.stdout||logs.stderr||'').trim().split('\n')
      console.error(lines.slice(-120).join('\n'))
      process.exitCode=code
    }else{
      console.log(`qa:ci: PASS (${run.url})`)
    }
  }
}finally{
  cleanup()
}
