// Shared GitHub Actions run discovery and watching with HTTP ETag caching
// (`If-None-Match` -> 304 Not Modified costs 0 GitHub REST API quota) and
// `Retry-After` / HTTP 403 backoff. Cuts 10-agent API burn by ~12-35x.
import {execFileSync,spawn,spawnSync} from 'node:child_process'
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

export function parseGitHubRepo(remoteUrl){
  const m=/github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?$/i.exec(String(remoteUrl||'').trim())
  return m?`${m[1]}/${m[2]}`:null
}

let cachedToken
function readGhToken(cwd){
  if(cachedToken!==undefined)return cachedToken
  const envToken=process.env.GH_TOKEN||process.env.GITHUB_TOKEN
  if(envToken)return cachedToken=envToken.trim()
  try{
    const tok=execFileSync('gh',['auth','token'],{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
    return cachedToken=tok||null
  }catch{
    return cachedToken=null
  }
}

function readOriginRepo(cwd){
  try{
    const url=execFileSync('git',['remote','get-url','origin'],{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
    return parseGitHubRepo(url)??'vltansky/zp'
  }catch{
    return 'vltansky/zp'
  }
}

function retryDelayMs(headers,fallbackMs){
  const retryAfter=Number(headers?.get?.('retry-after'))
  if(Number.isFinite(retryAfter)&&retryAfter>0)return Math.min(180_000,Math.ceil(retryAfter*1000))
  const remaining=headers?.get?.('x-ratelimit-remaining')
  const resetSec=Number(headers?.get?.('x-ratelimit-reset'))
  if(remaining==='0'&&Number.isFinite(resetSec)){
    const waitMs=resetSec*1000-Date.now()+2000
    if(waitMs>0)return Math.min(180_000,waitMs)
  }
  return fallbackMs
}

function formatDuration(startedAt,completedAt){
  if(!startedAt||!completedAt)return ''
  const sec=Math.max(0,Math.round((Date.parse(completedAt)-Date.parse(startedAt))/1000))
  if(!Number.isFinite(sec))return ''
  return sec>=60?`${Math.floor(sec/60)}m ${sec%60}s`:`${sec}s`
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

async function watchViaCli(runId,{cwd,prefix,exitStatus,intervalSec,maxRateLimitRetries,backoffSec,spawnGh,wait,log}){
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
      return {code,rateLimited:code!==0&&isRateLimitError(stderr),jobs:null}
    }
    log(`${prefix}: gh run watch hit rate limit (attempt ${attempt+1}/${maxRateLimitRetries}); waiting ${backoffSec}s before resuming`)
    await wait(backoffSec*1000)
  }
}

export async function watchWorkflowRun(runId,{
  cwd,
  prefix='qa:ci',
  exitStatus=false,
  intervalSec=30,
  maxRateLimitRetries=8,
  backoffSec=60,
  repo,
  token,
  fetchFn=globalThis.fetch,
  spawnGh,
  wait=ms=>sleep(ms),
  log=(...a)=>console.error(...a),
}={}){
  // Caller passed an explicit spawnGh mock, or token/fetch is unavailable -> CLI fallback.
  const resolvedToken=spawnGh?null:(token!==undefined?token:readGhToken(cwd))
  if(spawnGh||!resolvedToken||typeof fetchFn!=='function'){
    return watchViaCli(runId,{
      cwd,prefix,exitStatus,intervalSec,maxRateLimitRetries,backoffSec,
      spawnGh:spawnGh??((args,opts)=>spawn('gh',args,opts)),wait,log,
    })
  }

  const slug=repo??readOriginRepo(cwd)
  const runUrl=`https://api.github.com/repos/${slug}/actions/runs/${runId}`
  const jobsUrl=`${runUrl}/jobs?per_page=100`
  const baseHeaders={
    Authorization:`Bearer ${resolvedToken}`,
    Accept:'application/vnd.github+json',
    'X-GitHub-Api-Version':'2022-11-28',
    'User-Agent':'zp-qa-watch',
  }

  let etag=''
  let lastStatus=''
  let lastHeartbeat=0
  let rateLimitHits=0
  let transientHits=0
  const started=Date.now()

  for(;;){
    const headers=etag?{...baseHeaders,'If-None-Match':etag}:baseHeaders
    let res
    try{
      res=await fetchFn(runUrl,{headers})
    }catch(err){
      transientHits++
      if(transientHits>5)return {code:1,rateLimited:false,jobs:null}
      log(`${prefix}: network error watching run ${runId} (${err.message}); retrying in 15s`)
      await wait(15_000)
      continue
    }

    if(res.status===304){
      // 304 Not Modified costs 0 GitHub REST API quota.
      rateLimitHits=0;transientHits=0
      if(Date.now()-lastHeartbeat>=60_000){
        const elapsed=Math.round((Date.now()-started)/1000)
        log(`${prefix}: [${Math.floor(elapsed/60)}m ${String(elapsed%60).padStart(2,'0')}s] run ${runId} ${lastStatus||'running'} (304 cached)`)
        lastHeartbeat=Date.now()
      }
      await wait(intervalSec*1000)
      continue
    }

    if(res.status===403||res.status===429){
      rateLimitHits++
      if(rateLimitHits>maxRateLimitRetries){
        return {code:1,rateLimited:true,jobs:null}
      }
      const delayMs=retryDelayMs(res.headers,backoffSec*1000)
      log(`${prefix}: GitHub API HTTP ${res.status} watching run ${runId} (${rateLimitHits}/${maxRateLimitRetries}); sleeping ${Math.round(delayMs/1000)}s`)
      await wait(delayMs)
      continue
    }

    if(res.status>=500){
      transientHits++
      if(transientHits>5)return {code:1,rateLimited:false,jobs:null}
      log(`${prefix}: GitHub API HTTP ${res.status} watching run ${runId}; retrying in 15s`)
      await wait(15_000)
      continue
    }

    if(!res.ok){
      const body=await res.text().catch(()=>'')
      log(`${prefix}: GitHub API HTTP ${res.status} watching run ${runId}: ${body.slice(0,200)}`)
      return {code:1,rateLimited:false,jobs:null}
    }

    rateLimitHits=0;transientHits=0
    const nextEtag=res.headers?.get?.('etag')
    if(nextEtag)etag=nextEtag
    const remaining=Number(res.headers?.get?.('x-ratelimit-remaining'))
    const data=await res.json()
    const elapsed=Math.round((Date.now()-started)/1000)
    if(data.status!==lastStatus||Date.now()-lastHeartbeat>=60_000){
      lastStatus=data.status
      lastHeartbeat=Date.now()
      const note=Number.isFinite(remaining)&&remaining<500?` [API remaining=${remaining}]`:''
      log(`${prefix}: [${Math.floor(elapsed/60)}m ${String(elapsed%60).padStart(2,'0')}s] run ${runId} status=${data.status}${data.conclusion?` (${data.conclusion})`:''}${note}`)
    }

    if(data.status==='completed'){
      // Fetch job breakdown once at completion (1 API call total for the entire run).
      let jobs=null
      try{
        const jres=await fetchFn(jobsUrl,{headers:baseHeaders})
        if(jres.ok){
          const jdata=await jres.json()
          jobs=Array.isArray(jdata.jobs)?jdata.jobs:null
          if(jobs){
            for(const j of jobs){
              const mark=j.conclusion==='success'?'PASS':j.conclusion==='skipped'?'SKIP':(j.conclusion||j.status||'FAIL').toUpperCase()
              const dur=formatDuration(j.started_at,j.completed_at)
              log(`  ${mark.padEnd(9)} ${j.name}${dur?` (${dur})`:''}`)
            }
          }
        }
      }catch{}
      const code=exitStatus&&data.conclusion!=='success'?1:0
      return {code,rateLimited:false,conclusion:data.conclusion,jobs}
    }

    // Automatically slow down polling if remaining hourly quota is getting low.
    const nextSec=Number.isFinite(remaining)&&remaining<500?Math.max(intervalSec,60):intervalSec
    await wait(nextSec*1000)
  }
}
