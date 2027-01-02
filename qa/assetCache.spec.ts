import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {assetCache} from '../assetCache.mjs'

const scope='https://example.org/zp/'
const main=scope+'assets/main-12345678.js',old=scope+'assets/main-87654321.js'
const year=365*24*60*60*1000

function serveWorker(){
  const bundle=Object.fromEntries([
    'assets/main-12345678.js','assets/index-abcdefgh.css','assets/sky.mobile-__345678.webp',
    'assets/sky.HzBz6QgW.hdr','assets/sky-HzBz6QgW.hdr','assets/radio-Jj4G8gW_.mp3',
    'assets/tavria.glb-abcdefgh.bin','assets/city-abcdefedabcdefed.bin',
    'assets/unchanged.webp','assets/logo.svg','index.html','changelog.json'
  ].map(name=>[name,{}]))
  let script=''
  assetCache.generateBundle.handler.call({emitFile(asset:{fileName:string;source:string}){
    assert.equal(asset.fileName,'asset-cache.js')
    script=asset.source
  }},{},bundle)
  assert.doesNotMatch(script,/^(.*(?:\.bin|\.html|\.json|unchanged\.webp))\n/)
  const stored=new Map<string,Response>(),calls:string[]=[],events=new Map<string,(event:unknown)=>void>()
  const state={local:undefined as Response|undefined,now:Date.UTC(2026,0,1),failStorage:false,failNetwork:false,transient:0,refused:0,retryAfter:'',controls:'public,max-age=0,must-revalidate',contentType:'text/javascript'}
  let claimed=false
  const cache={
    match:async(request:Request)=>stored.get(request.url)?.clone(),
    put:async(request:Request,response:Response)=>{stored.set(request.url,response)},
    keys:async()=>Array.from(stored.keys(),url=>new Request(url)),
    delete:async(request:Request)=>stored.delete(request.url)
  }
  runInNewContext(script,{
    Response,URL,setTimeout:(fn:()=>void)=>fn(),
    self:{navigator:{language:'en'},registration:{scope},clients:{claim:async()=>{claimed=true}},addEventListener:(name:string,handler:(event:unknown)=>void)=>events.set(name,handler)},
    caches:{open:async()=>{if(state.failStorage)throw Error('storage disabled');return cache}},
    Date:class extends Date{static now(){return state.now}},
    fetch:async(input:Request|string,options?:RequestInit)=>{
      const request=new Request(input)
      if(options?.cache==='only-if-cached'){
        assert.equal(options.mode,'same-origin')
        return state.local?.clone()??new Response(null,{status:504})
      }
      calls.push(request.url)
      if(state.refused>0){state.refused--;return new Response('<html>',{status:429,headers:{'cf-mitigated':'challenge'}})}
      if(state.transient===-1){state.transient=0;throw new TypeError('offline')}
      if(state.transient>0){state.transient--;return new Response(null,{status:state.transient===1?429:503,headers:{'retry-after':state.retryAfter}})}
      return new Response('asset '+calls.length,{status:state.failNetwork?404:200,headers:{
        date:new Date(state.now).toUTCString(),'content-type':state.contentType,'cache-control':state.controls
      }})
    }
  })
  async function request(url:string,init?:RequestInit,navigate=false){
    const tasks:Promise<void>[]=[],event={request:new Request(url,init),
      waitUntil:(task:Promise<void>)=>tasks.push(task),respondWith:(value:Promise<Response>)=>response=value}
    let response:Promise<Response>|undefined
    if(navigate)Object.defineProperty(event.request,'mode',{value:'navigate'})
    events.get('fetch')!(event)
    const result=await response
    await Promise.all(tasks)
    return result
  }
  const activate=()=>new Promise<void>(resolve=>events.get('activate')!({waitUntil:(task:Promise<void>)=>resolve(task)}))
  return {activate,request,stored,calls,state,get claimed(){return claimed}}
}

test('only exact versioned build assets are cached, and activation never downloads them',async()=>{
  const worker=serveWorker()
  worker.stored.set(old,new Response('gone'))
  await worker.activate()
  assert.ok(worker.claimed)
  assert.equal(worker.stored.size,0)
  assert.deepEqual(worker.calls,[])
  for(const url of [scope,scope+'index.html',scope+'changelog.json',scope+'assets/logo.svg',
    scope+'assets/tavria.glb-abcdefgh.bin',scope+'assets/city-abcdefedabcdefed.bin',main+'?changed',old,
    main.replace('example.org','elsewhere.org')])assert.equal(await worker.request(url),undefined,url)
  for(const init of [{method:'HEAD'},{headers:{Range:'bytes=0-1'}},{headers:{Authorization:'local'}},{cache:'no-store'}] as RequestInit[]){
    assert.equal(await worker.request(main,init),undefined)
  }
  assert.deepEqual(worker.calls,[])
  for(const asset of [main,scope+'assets/sky.mobile-__345678.webp',scope+'assets/index-abcdefgh.css',
    scope+'assets/sky-HzBz6QgW.hdr',scope+'assets/radio-Jj4G8gW_.mp3']){
    assert.ok(await worker.request(asset),asset)
    assert.ok(worker.stored.has(asset),asset)
  }
})

test('a warm asset is served without revalidation until the one-year boundary',async()=>{
  const worker=serveWorker()
  assert.equal(await (await worker.request(main))!.text(),'asset 1')
  worker.state.now+=year-1000
  assert.equal(await (await worker.request(main))!.text(),'asset 1')
  assert.equal(worker.calls.length,1)
  worker.state.now+=1000
  assert.equal(await (await worker.request(main))!.text(),'asset 2')
  assert.equal(worker.calls.length,2)
})

test('unavailable storage, server errors and an HTML fallback are never cached',async()=>{
  const worker=serveWorker()
  worker.state.failStorage=true
  assert.ok((await worker.request(main))!.ok)
  worker.state.failStorage=false
  worker.state.failNetwork=true
  assert.equal((await worker.request(main))!.status,404)
  worker.state.failNetwork=false
  worker.state.controls='no-store'
  assert.ok((await worker.request(main))!.ok)
  worker.state.controls='public'
  worker.state.contentType='text/html'
  assert.ok((await worker.request(main))!.ok)
  assert.equal(worker.stored.size,0)
})

test('recover transient script and stylesheet failures before the module loader remembers them',async()=>{
  for(const url of [main,scope+'assets/index-abcdefgh.css']){
    for(const failures of [-1,2,5]){
      const worker=serveWorker()
      worker.state.transient=failures
      assert.equal((await worker.request(url))!.ok,failures!==5)
      assert.equal(worker.calls.length,failures===-1?2:3)
      assert.equal(worker.stored.has(url),failures!==5)
    }
  }
  const worker=serveWorker()
  worker.state.failNetwork=true
  assert.equal((await worker.request(main))!.status,404)
  assert.equal(worker.calls.length,1)
  // The firewall in front of the host needs more patience than a server error.
  for(const refused of [5,9]){
    const challenged=serveWorker()
    challenged.state.refused=refused
    assert.equal((await challenged.request(main))!.status,refused===5?200:429)
    assert.equal(challenged.calls.length,6)
  }
})

test('an offline launch offers retry without caching HTML or intercepting other pages',async()=>{
  const worker=serveWorker()
  worker.state.transient=-1
  assert.equal(await worker.request(scope+'changelog/',{},true),undefined)
  const offline=await worker.request(scope+'?en',{},true)
  assert.equal(offline!.status,503)
  assert.match(await offline!.text(),/location.reload/)
  assert.equal((await worker.request(scope,{},true))!.status,200)
  assert.equal(worker.stored.size,0)
})

test('the short address opens the page file without the redirects of the host',async()=>{
  const worker=serveWorker()
  for(const end of ['','?en','?en#april','#april','index.html?en'])await worker.request(scope+end,{},true)
  assert.deepEqual(worker.calls,['','?en','?en','','?en'].map(query=>scope+'index.html'+query))
})

test('a busy host is asked for the page again, then the player gets a retry button',async()=>{
  const worker=serveWorker()
  worker.state.transient=2
  assert.equal((await worker.request(scope,{},true))!.status,200)
  assert.equal(worker.calls.length,3)
  worker.state.transient=9
  const busy=await worker.request(scope,{},true)
  assert.equal(busy!.status,503)
  assert.match(await busy!.text(),/location.reload/)
  assert.equal(worker.calls.length,6)
  // A wait past ten seconds is left to the player instead of being cut short.
  worker.state.retryAfter='60'
  assert.equal((await worker.request(scope,{},true))!.status,503)
  assert.equal(worker.calls.length,7)
  assert.equal(worker.stored.size,0)
})

test('promote a browser cache hit from before worker control and retain unchanged hashes on upgrade',async()=>{
  const worker=serveWorker()
  const headers={date:new Date(worker.state.now).toUTCString(),'cache-control':'public,max-age=0,must-revalidate'}
  worker.state.local=new Response('entry',{headers})
  assert.equal(await (await worker.request(main))!.text(),'entry')
  worker.stored.set(old,new Response('obsolete'))
  worker.state.local=undefined
  await worker.activate()
  assert.equal(worker.stored.has(old),false)
  assert.equal(await (await worker.request(main))!.text(),'entry')
  assert.deepEqual(worker.calls,[])
  const css=scope+'assets/index-abcdefgh.css'
  await worker.request(css)
  assert.deepEqual(worker.calls,[css])
})

test('ignore unusable HTTP cache entries and explicit reloads',async()=>{
  for(const override of [{'cache-control':'private'},{'cache-control':'no-store'},{'content-type':'text/html'},
    {date:new Date(0).toUTCString()},{}]){
    const worker=serveWorker()
    worker.state.local=new Response('skip',{headers:{date:new Date(worker.state.now).toUTCString(),...override}})
    const init:RequestInit=Object.keys(override).length?{}:{cache:'reload'}
    assert.equal(await (await worker.request(main,init))!.text(),'asset 1')
  }
})
