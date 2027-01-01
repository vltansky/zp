// Shared GitHub Actions run discovery and watching with rate-limit backoff.
// Keeps 10 parallel agents from silently timing out or deleting live branches
// when `gh run list` / `gh run watch` hits GitHub's HTTP 403 secondary rate limit.
import {spawn,spawnSync} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'

const RATE_LIMIT=/\b(?:403|429)\b|rate limit/i

export function isRateLimitError(text){
  return RATE_LIMIT.test(String(text||''))
}

export function parseRunUrl(output){
  const match=/https:\/\/github\.com\/[^\s]+\/actions\/runs\/(\d+)/.exec(String(output||''))
  if(!match)return null
  return {databaseId:Number(match[1]),url:match[0]}
}

export async function discoverWorkflowRun({
  workflow,
  remoteBranch,
  sha,
  cwd,
  prefix='qa:ci',
  initialOutput='',
  timeoutMs=90_000,
  rateLimitTimeoutMs=300_000,
  pollMs=8_000,
  runGh=(args,opts)=>spawnSync('gh',args,{cwd:opts.cwd,encoding:'utf8'}),
  wait=ms=>sleep(ms),
  log=(...a)=>console.error(...a),
}){
  const direct=parseRunUrl(initialOutput)
  if(direct)return {run:direct,keepBranch:false,error:null}

  const started=Date.now()
  let deadline=started+timeoutMs
  let backoffMs=15_000
  let rateLimited=false
  let lastError=''
  let warnedError=''

  while(Date.now()<deadline){
    const raw=runGh(
      ['run','list','--workflow',workflow,'--branch',remoteBranch,'--commit',sha,'--json','databaseId,status,conclusion,url,headBranch','--limit','5'],
      {cwd}
    )
    if(raw.status===0&&raw.stdout?.trim()){
      const list=JSON.parse(raw.stdout)
      const found=list.find(r=>r.headBranch===remoteBranch)??list[0]
      if(found)return {run:found,keepBranch:false,error:null}
      await wait(Math.min(pollMs,Math.max(0,deadline-Date.now())))
      continue
    }
    const errText=(raw.stderr||raw.stdout||`gh run list exited ${raw.status}`).trim()
    lastError=errText
    if(isRateLimitError(errText)){
      rateLimited=true
      // Extend deadline on rate limit instead of abandoning a live workflow run at 60s.
      deadline=Math.max(deadline,started+rateLimitTimeoutMs)
      const step=Math.min(backoffMs,Math.max(0,deadline-Date.now()))
      log(`${prefix}: gh rate-limited during run discovery (${errText.split('\n')[0]}); backing off ${Math.round(step/1000)}s`)
      backoffMs=Math.min(60_000,backoffMs*2)
      if(step>0)await wait(step)
    }else{
      if(errText!==warnedError){
        log(`${prefix}: gh run list error: ${errText.split('\n')[0]}`)
        warnedError=errText
      }
      const step=Math.min(pollMs,Math.max(0,deadline-Date.now()))
      if(step>0)await wait(step)
    }
  }
  return {run:null,keepBranch:rateLimited,error:lastError||null}
}

export async function watchWorkflowRun(runId,{
  cwd,
  prefix='qa:ci',
  exitStatus=false,
  intervalSec=30,
  maxRateLimitRetries=5,
  backoffSec=60,
  spawnGh=(args,opts)=>spawn('gh',args,opts),
  wait=ms=>sleep(ms),
  log=(...a)=>console.error(...a),
}={}){
  const args=['run','watch',String(runId),'--interval',String(intervalSec)]
  if(exitStatus)args.push('--exit-status')
  for(let attempt=0;;attempt++){
    let stderr=''
    const code=await new Promise((resolveExit,reject)=>{
      const child=spawnGh(args,{cwd,stdio:['inherit','inherit','pipe']})
      child.stderr?.on('data',chunk=>{
        const text=String(chunk)
        stderr+=text
        process.stderr.write(text)
      })
      child.once('error',reject)
      child.once('exit',c=>resolveExit(c??1))
    })
    if(code===0||!isRateLimitError(stderr)||attempt>=maxRateLimitRetries){
      return {code,rateLimited:code!==0&&isRateLimitError(stderr)}
    }
    log(`${prefix}: gh run watch hit rate limit (attempt ${attempt+1}/${maxRateLimitRetries}); waiting ${backoffSec}s before resuming`)
    await wait(backoffSec*1000)
  }
}
