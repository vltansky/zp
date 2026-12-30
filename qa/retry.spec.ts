import assert from 'node:assert/strict'
import test from 'node:test'
import {again,patientFetch,patientRead} from '../src/retry.ts'

function host(...answers:(Response|Error)[]){
  const waits:number[]=[]
  let asked=0
  return {waits,get asked(){return asked},wait:async(ms:number)=>{waits.push(ms)},request:async()=>{
    const answer=answers[Math.min(asked++,answers.length-1)]
    if(answer instanceof Error)throw answer
    return answer
  }}
}

test('a refused file is asked for again, as late as the host asks',async()=>{
  const h=host(new Response('',{status:429,headers:{'retry-after':'3'}}),new Response('',{status:503}),new TypeError('Failed to fetch'),new Response('map'))
  assert.equal(await (await patientFetch(h.request,h.wait)).text(),'map')
  assert.deepEqual(h.waits,[3000,1800,4500])
})

test('a missing file and a timeout are final',async()=>{
  const missing=host(new Response('',{status:404}))
  assert.equal((await patientFetch(missing.request,missing.wait)).status,404)
  assert.equal(missing.asked,1)
  const late=host(new Error('Map timeout'))
  await assert.rejects(patientFetch(late.request,late.wait),/Map timeout/)
  assert.equal(late.asked,1)
})

test('a file refused every time ends the start',async()=>{
  const h=host(new Response('',{status:429}))
  assert.equal((await patientFetch(h.request,h.wait)).status,429)
  assert.equal(h.asked,4)
  const broken=host(Error('decode'))
  await assert.rejects(again(broken.request,broken.wait),/decode/)
  assert.equal(broken.asked,4)
})

test('a dropped map body retries the entire transfer within the original request budget',async()=>{
  const broken=()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array([1]));c.error(new TypeError('terminated'))}}))
  const h=host(broken(),new Response('complete'))
  const read=(response:Response)=>response.text()
  assert.equal(await patientRead(h.request,read,h.wait),'complete')
  assert.deepEqual(h.waits,[600])
  const exhausted=host(new TypeError(),new Response('',{status:503}),broken(),broken())
  await assert.rejects(patientRead(exhausted.request,read,exhausted.wait),/terminated/)
  assert.equal(exhausted.asked,4)
  const timed=host(new Response(new ReadableStream({start(c){c.error(Error('Map timeout'))}})))
  await assert.rejects(patientRead(timed.request,read,timed.wait),/Map timeout/)
  assert.equal(timed.asked,1)
})

test('a stale map miss gets one fresh download, without retrying a permanent refusal',async()=>{
  const {readPack}=await import('../src/retry.ts')
  for(const status of [404,403]){
    const caches:RequestCache[]=[]
    const task=readPack(async options=>{
      caches.push(options.cache)
      return caches.length===1?new Response('',{status}):new Response('city')
    },async response=>{
      if(!response.ok)throw Error(String(response.status))
      return response.text()
    },30000)
    if(status===404)assert.equal(await task,'city')
    else await assert.rejects(task,/403/)
    assert.deepEqual(caches,status===404?['default','reload']:['default'])
  }
})

test('an idle pack gets a new signal once and clears its deadline after completion',async()=>{
  const {readPack}=await import('../src/retry.ts')
  for(const recover of [true,false]){
    const signals:AbortSignal[]=[]
    const task=readPack(async({signal})=>{
      signals.push(signal)
      if(recover&&signals.length===2)return new Response('city')
      return new Promise<Response>((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason)))
    },response=>response.text(),10)
    if(recover)assert.equal(await task,'city')
    else await assert.rejects(task,/timeout/)
    await new Promise(resolve=>setTimeout(resolve,20))
    assert.deepEqual(signals.map(s=>s.aborted),[true,!recover])
  }
})
