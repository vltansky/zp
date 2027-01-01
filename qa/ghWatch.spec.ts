import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {test} from 'node:test'
import {discoverWorkflowRun,isRateLimitError,parseRunUrl,watchWorkflowRun} from './ghWatch.mjs'

test('parseRunUrl extracts run id directly from gh workflow run output',()=>{
  const out='✓ Created workflow_dispatch event for qa-branch.yml\nhttps://github.com/vltansky/zp/actions/runs/53199843472\n'
  assert.deepEqual(parseRunUrl(out),{databaseId:53199843472,url:'https://github.com/vltansky/zp/actions/runs/53199843472'})
  assert.equal(parseRunUrl('no url here'),null)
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

test('watchWorkflowRun retries when gh run watch fails with HTTP 403',async()=>{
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
  assert.deepEqual(res,{code:0,rateLimited:false})
})
