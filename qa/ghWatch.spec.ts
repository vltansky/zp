import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {test} from 'node:test'
import {discoverWorkflowRun,isRateLimitError,parseGitHubRepo,parseRunUrl,watchWorkflowRun} from './ghWatch.mjs'

test('parseRunUrl and parseGitHubRepo extract ids and slugs cleanly',()=>{
  const out='✓ Created workflow_dispatch event for qa-branch.yml\nhttps://github.com/vltansky/zp/actions/runs/53199843472\n'
  assert.deepEqual(parseRunUrl(out),{databaseId:53199843472,url:'https://github.com/vltansky/zp/actions/runs/53199843472'})
  assert.equal(parseRunUrl('no url here'),null)
  assert.equal(parseGitHubRepo('https://github.com/vltansky/zp.git'),'vltansky/zp')
  assert.equal(parseGitHubRepo('git@github.com:vltansky/zp.git'),'vltansky/zp')
})

test('discoverWorkflowRun uses direct dispatch URL without calling gh run list',async()=>{
  let calls=0
  const res=await discoverWorkflowRun({
    workflow:'qa-branch.yml',remoteBranch:'qa-scoped/x',sha:'abc',cwd:'.',
    initialOutput:'https://github.com/vltansky/zp/actions/runs/12345',
    runGh:()=>{calls++;return {status:0,stdout:'[]',stderr:''}},
  })
  assert.equal(calls,0)
  assert.equal(res.run?.databaseId,12345)
  assert.equal(res.keepBranch,false)
})

test('discoverWorkflowRun logs stderr, backs off on HTTP 403, and succeeds once rate limit clears',async()=>{
  const waits:number[]=[],logs:string[]=[]
  let attempt=0
  const res=await discoverWorkflowRun({
    workflow:'qa-branch.yml',remoteBranch:'qa/x',sha:'abc',cwd:'.',
    timeoutMs:50,rateLimitTimeoutMs:200,pollMs:5,
    wait:async ms=>{waits.push(ms)},
    log:msg=>{logs.push(String(msg))},
    runGh:()=>{
      attempt++
      if(attempt<=2)return {status:1,stdout:'',stderr:'HTTP 403: You have exceeded a secondary rate limit'}
      return {status:0,stdout:JSON.stringify([{databaseId:99,url:'https://github.com/vltansky/zp/actions/runs/99',headBranch:'qa/x'}]),stderr:''}
    },
  })
  assert.equal(res.run?.databaseId,99)
  assert.equal(res.keepBranch,false)
  assert.equal(attempt,3)
  assert.equal(waits.length,2)
  assert.ok(logs.some(l=>l.includes('403')&&l.includes('backing off')))
})

test('discoverWorkflowRun sets keepBranch=true when discovery times out due to 403 rate limit',async()=>{
  const logs:string[]=[]
  const res=await discoverWorkflowRun({
    workflow:'qa-branch.yml',remoteBranch:'qa/x',sha:'abc',cwd:'.',
    timeoutMs:5,rateLimitTimeoutMs:15,pollMs:5,
    wait:async()=>{await new Promise(r=>setTimeout(r,10))},
    log:msg=>{logs.push(String(msg))},
    runGh:()=>({status:1,stdout:'',stderr:'HTTP 403: API rate limit exceeded'}),
  })
  assert.equal(res.run,null)
  assert.equal(res.keepBranch,true)
  assert.match(res.error??'',/403/)
  assert.ok(isRateLimitError(res.error))
})

test('watchWorkflowRun sends If-None-Match ETag, handles 304 and Retry-After 403, and fetches jobs once at completion',async()=>{
  const seenHeaders:Record<string,string>[]=[]
  const waits:number[]=[]
  let step=0
  const makeRes=(status:number,body:any,headers:Record<string,string>={})=>({
    status,
    ok:status>=200&&status<300,
    headers:new Headers(headers),
    json:async()=>body,
    text:async()=>JSON.stringify(body),
  })
  const fetchFn=async(url:string,init?:{headers?:Record<string,string>})=>{
    seenHeaders.push(init?.headers??{})
    if(url.endsWith('/jobs?per_page=100')){
      return makeRes(200,{jobs:[{name:'Guard (files phone)',conclusion:'success',started_at:'2027-01-01T00:00:00Z',completed_at:'2027-01-01T00:02:30Z'}]})
    }
    step++
    if(step===1)return makeRes(200,{status:'in_progress',conclusion:null},{etag:'"v1"','x-ratelimit-remaining':'4900'})
    if(step===2)return makeRes(304,null)
    if(step===3)return makeRes(403,{message:'secondary rate limit'},{'retry-after':'12'})
    return makeRes(200,{status:'completed',conclusion:'success'},{etag:'"v2"','x-ratelimit-remaining':'4899'})
  }
  const res=await watchWorkflowRun(555,{
    cwd:'.',repo:'vltansky/zp',token:'test-tok',exitStatus:true,intervalSec:30,
    fetchFn:fetchFn as any,wait:async ms=>{waits.push(ms)},log:()=>{},
  })
  assert.equal(res.code,0)
  assert.equal(res.rateLimited,false)
  assert.equal(res.jobs?.length,1)
  assert.equal(seenHeaders[0]['If-None-Match'],undefined)
  assert.equal(seenHeaders[1]['If-None-Match'],'"v1"')
  assert.equal(seenHeaders[2]['If-None-Match'],'"v1"')
  assert.deepEqual(waits,[30_000,30_000,12_000])
})

test('watchWorkflowRun CLI fallback retries when gh run watch fails with HTTP 403',async()=>{
  let calls=0
  const waits:number[]=[]
  const spawnGh=()=>{
    calls++
    const child=new EventEmitter() as EventEmitter & {stderr:EventEmitter}
    child.stderr=new EventEmitter()
    queueMicrotask(()=>{
      if(calls===1){
        child.stderr.emit('data','failed to get jobs: HTTP 403: API rate limit exceeded\n')
        child.emit('exit',1)
      }else{
        child.emit('exit',0)
      }
    })
    return child
  }
  const res=await watchWorkflowRun(42,{
    cwd:'.',exitStatus:true,backoffSec:1,maxRateLimitRetries:2,
    spawnGh:spawnGh as any,wait:async ms=>{waits.push(ms)},log:()=>{},
  })
  assert.equal(calls,2)
  assert.deepEqual(waits,[1000])
  assert.deepEqual(res,{code:0,rateLimited:false,jobs:null})
})
