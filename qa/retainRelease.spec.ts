import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {isHashedAsset,manifestName,parseManifest,planRetention,productionRelease,retainReleaseAssets,retainRelease} from '../retainRelease.mjs'

const hour=60*60*1000
const quiet=()=>{}

function tempDir(t){
  const dir=mkdtempSync(join(tmpdir(),'zp-retain-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}

function build(dir,files){
  rmSync(dir,{recursive:true,force:true})
  mkdirSync(join(dir,'assets'),{recursive:true})
  for(const [name,body] of Object.entries(files))writeFileSync(join(dir,'assets',name),body)
  writeFileSync(join(dir,'index.html'),'<script src="/zp/assets/index-NEWBUILD.js"></script>')
}

// Serves a published release: its manifest and assets, with optional faults.
async function serve(t,state){
  const server=createServer((req,res)=>{
    const url=new URL(req.url,'http://x')
    state.requests.push(url.pathname+url.search)
    if(state.failFor&&state.failFor[url.pathname.replace('/assets/','')]>0){state.failFor[url.pathname.replace('/assets/','')]--;res.writeHead(503);res.end('busy');return}
    if(state.hang)return
    if(url.pathname==='/'+manifestName){
      if(state.manifest===undefined){res.writeHead(404,{'content-type':'text/plain'});res.end('not found');return}
      res.writeHead(200,{'content-type':typeof state.manifest==='string'?'text/html':'application/json'})
      res.end(typeof state.manifest==='string'?state.manifest:JSON.stringify(state.manifest))
      return
    }
    const name=decodeURIComponent(url.pathname.replace(/^\/assets\//,''))
    if(state.htmlFor===name){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><html></html>');return}
    const body=state.assets[name]
    if(body===undefined){res.writeHead(404,{'content-type':'text/plain'});res.end('missing');return}
    res.writeHead(200,{'content-type':'application/octet-stream'})
    res.end(body)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.closeAllConnections?.();server.close()})
  return 'http://127.0.0.1:'+server.address().port+'/'
}

const manifestOf=dir=>JSON.parse(readFileSync(join(dir,manifestName),'utf8'))

test('only content-hashed asset names are retained',()=>{
  for(const name of ['draco_decoder-Z1_iN-Ht.wasm','faults-BHZrhhvP.txt','restore-a0fb1c816b3c.js','index-N73Ua_7t.js','city-7c38c485bfe63af8.bin','region--1_-3-96257699af58b7e3.bin','lada2107.mobile.glb-CDFOFq00.bin','sky-HzBz6QgW.hdr'])
    assert.equal(isHashedAsset(name),true,name)
  for(const name of ['restore-zzzzzzzzzzzz.js','../restore-a0fb1c816b3c.js','index.html','asset-cache.js','release-assets.json','../index-N73Ua_7t.js','a/b-N73Ua_7t.js','portal.jpg','x-N73Ua_7t.wasm',''])
    assert.equal(isHashedAsset(name),false,name)
})

test('runs only in the production Wix build of main',()=>{
  const prod={ZP_WIX_HOSTED:'1',GITHUB_ACTIONS:'true',GITHUB_REF:'refs/heads/main'}
  assert.equal(productionRelease(prod),true)
  assert.equal(productionRelease({...prod,GITHUB_REF:'refs/heads/vladta/wix-accounts-preview'}),false)
  assert.equal(productionRelease({...prod,ZP_WIX_HOSTED:undefined}),false)
  assert.equal(productionRelease({...prod,GITHUB_ACTIONS:undefined}),false)
  assert.equal(retainRelease.enforce,'post')
})

test('manifest parsing rejects pages and foreign formats',()=>{
  assert.equal(parseManifest('<!doctype html>'),null)
  assert.equal(parseManifest('{"files":{}}'),null)
  assert.deepEqual(parseManifest(JSON.stringify({version:1,files:{'a-12345678.js':{seen:5,bytes:3},'../x-12345678.js':{seen:5,bytes:3}}})),[{name:'a-12345678.js',seen:5,bytes:3}])
})

test('plans whole releases, newest first, within age and size caps',()=>{
  const now=10*hour,min=60*1000
  const entries=[
    {name:'a-11111111.js',seen:now-20*min,bytes:50},
    {name:'b-11111111.js',seen:now-20*min,bytes:50},
    {name:'c-22222222.js',seen:now-40*min,bytes:80},
    {name:'d-33333333.js',seen:now-2*hour,bytes:10},
    {name:'same-44444444.js',seen:now-20*min,bytes:10}
  ]
  const plan=planRetention(entries,new Map([['same-44444444.js',10]]),{now,maxExtraBytes:150})
  assert.deepEqual(plan.kept.map(f=>f.name),['a-11111111.js','b-11111111.js'])
  assert.equal(plan.expired,1)
  assert.equal(plan.overBudget,1)
  const byFiles=planRetention(entries,new Map(),{now,maxExtraFiles:3})
  assert.equal(byFiles.kept.length,3)
})

test('keeps earlier releases beside the new build and chains them',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  const state={requests:[],assets:{}}
  const site=await serve(t,state)
  const t0=Date.now()-30*60*1000

  // First production build: nothing published yet.
  build(out,{'index-AAAAAAAA.js':'r1 index','discover-11111111.js':'r1 discover','region-0_1-1111111111111111.bin':'r1 region','shared-SSSSSSSS.bin':'shared'})
  await retainReleaseAssets({outDir:out,site,now:t0,log:quiet})
  const m1=manifestOf(out)
  assert.equal(Object.keys(m1.files).length,4)
  assert.equal(m1.files['index-AAAAAAAA.js'].seen,t0)

  // Second release: publish the first, change three files.
  state.manifest=m1
  state.assets={'index-AAAAAAAA.js':'r1 index','discover-11111111.js':'r1 discover','region-0_1-1111111111111111.bin':'r1 region','shared-SSSSSSSS.bin':'shared'}
  build(out,{'index-BBBBBBBB.js':'r2 index','discover-22222222.js':'r2 discover','region-0_1-2222222222222222.bin':'r2 region','shared-SSSSSSSS.bin':'shared'})
  const t1=t0+10*60*1000
  await retainReleaseAssets({outDir:out,site,now:t1,log:quiet})
  assert.equal(readFileSync(join(out,'assets','discover-11111111.js'),'utf8'),'r1 discover')
  assert.equal(readFileSync(join(out,'assets','region-0_1-1111111111111111.bin'),'utf8'),'r1 region')
  assert.equal(readFileSync(join(out,'assets','index-BBBBBBBB.js'),'utf8'),'r2 index')
  assert.ok(state.requests.some(r=>r.startsWith('/'+manifestName+'?t=')),'manifest request is cache-busted')
  assert.ok(!state.requests.some(r=>r.includes('shared-SSSSSSSS')),'unchanged files are not downloaded')
  const m2=manifestOf(out)
  assert.equal(m2.files['index-AAAAAAAA.js'].seen,t0)
  assert.equal(m2.files['index-BBBBBBBB.js'].seen,t1)

  // Third release keeps both earlier releases.
  state.manifest=m2
  Object.assign(state.assets,{'index-BBBBBBBB.js':'r2 index','discover-22222222.js':'r2 discover','region-0_1-2222222222222222.bin':'r2 region'})
  build(out,{'index-CCCCCCCC.js':'r3 index','discover-33333333.js':'r3 discover','region-0_1-3333333333333333.bin':'r3 region','shared-SSSSSSSS.bin':'shared'})
  await retainReleaseAssets({outDir:out,site,now:t1+10*60*1000,log:quiet})
  for(const name of ['discover-11111111.js','discover-22222222.js','discover-33333333.js','region-0_1-1111111111111111.bin','region-0_1-2222222222222222.bin'])
    assert.ok(existsSync(join(out,'assets',name)),name)
  assert.equal(readFileSync(join(out,'index.html'),'utf8'),'<script src="/zp/assets/index-NEWBUILD.js"></script>')
})

test('drops a whole earlier release when one of its files is gone or is a page',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  const t0=Date.now()-40*60*1000,t1=t0+10*60*1000
  const state={requests:[],assets:{
    'a-11111111.js':'a1','b-11111111.js':'b1',
    'a-22222222.js':'a2','b-22222222.js':'b2'
  },manifest:{version:1,files:{
    'a-11111111.js':{seen:t0,bytes:2},'b-11111111.js':{seen:t0,bytes:2},
    'a-22222222.js':{seen:t1,bytes:2},'b-22222222.js':{seen:t1,bytes:2}
  }}}
  const site=await serve(t,state)
  state.htmlFor='b-11111111.js'
  build(out,{'a-33333333.js':'a3'})
  await retainReleaseAssets({outDir:out,site,now:t1+60000,log:quiet})
  assert.ok(existsSync(join(out,'assets','a-22222222.js')))
  assert.ok(existsSync(join(out,'assets','b-22222222.js')))
  // The older release lost a file, so none of it is kept.
  assert.equal(existsSync(join(out,'assets','a-11111111.js')),false)
  assert.equal(existsSync(join(out,'assets','b-11111111.js')),false)
  assert.deepEqual(Object.keys(manifestOf(out).files).sort(),['a-22222222.js','a-33333333.js','b-22222222.js'])
})

test('fails open on an unreadable manifest and within the time limit',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  const state={requests:[],assets:{},manifest:'<!doctype html><html>error</html>'}
  const site=await serve(t,state)
  build(out,{'a-33333333.js':'a3'})
  await retainReleaseAssets({outDir:out,site,log:quiet})
  assert.deepEqual(Object.keys(manifestOf(out).files),['a-33333333.js'])

  state.manifest={version:1,files:{'a-11111111.js':{seen:Date.now(),bytes:2}}}
  state.hang=true
  build(out,{'a-44444444.js':'a4'})
  const started=Date.now()
  await retainReleaseAssets({outDir:out,site,budgetMs:500,log:quiet})
  assert.ok(Date.now()-started<5000)
  assert.deepEqual(Object.keys(manifestOf(out).files),['a-44444444.js'])
})

test('an unreachable site still publishes this release and its manifest',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  build(out,{'a-55555555.js':'a5'})
  await retainReleaseAssets({outDir:out,site:'http://127.0.0.1:9/',budgetMs:3000,log:quiet})
  assert.deepEqual(Object.keys(manifestOf(out).files),['a-55555555.js'])
})

test('retries a transient failure and keeps newer and older releases around a release that is gone',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  const t0=Date.now()-50*60*1000,t1=t0+10*60*1000,t2=t1+10*60*1000
  const state={requests:[],assets:{
    'a-11111111.js':'a1',
    
    'a-33333333.js':'a3','b-33333333.js':'b3'
  },failFor:{'a-33333333.js':1},manifest:{version:1,files:{
    'a-11111111.js':{seen:t0,bytes:2},
    'a-22222222.js':{seen:t1,bytes:2},
    'a-33333333.js':{seen:t2,bytes:2},'b-33333333.js':{seen:t2,bytes:2}
  }}}
  const site=await serve(t,state)
  build(out,{'a-44444444.js':'a4'})
  const lines=[]
  await retainReleaseAssets({outDir:out,site,now:t2+60000,log:line=>lines.push(line)})
  // One 503 is retried.
  assert.ok(existsSync(join(out,'assets','a-33333333.js')))
  // The middle release is gone from the site, the older one is still kept.
  assert.equal(existsSync(join(out,'assets','a-22222222.js')),false)
  assert.ok(existsSync(join(out,'assets','a-11111111.js')))
  assert.ok(lines.some(line=>line.includes('dropped releases')),lines.join('\n'))
})

test('a file that keeps failing stays in the manifest for the next build',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  const t0=Date.now()-20*60*1000
  const state={requests:[],assets:{'a-11111111.js':'a1','b-11111111.js':'b1'},failFor:{'b-11111111.js':9},manifest:{version:1,files:{
    'a-11111111.js':{seen:t0,bytes:2},'b-11111111.js':{seen:t0,bytes:2}
  }}}
  const site=await serve(t,state)
  build(out,{'a-22222222.js':'a2'})
  await retainReleaseAssets({outDir:out,site,now:t0+60000,log:quiet})
  assert.ok(existsSync(join(out,'assets','a-11111111.js')))
  assert.equal(existsSync(join(out,'assets','b-11111111.js')),false)
  assert.equal(manifestOf(out).files['b-11111111.js'].seen,t0)
})

test('packaging reuses only verified published bytes and refuses an incomplete release',async t=>{
  const root=tempDir(t),out=join(root,'dist'),cacheDir=join(root,'published')
  const name='a-11111111.js',now=Date.now()
  const state={requests:[] as string[],assets:{[name]:'a1'},manifest:{version:1,files:{[name]:{seen:now,bytes:2}}},failFor:{[name]:0}}
  const site=await serve(t,state)
  const run=async()=>{
    build(out,{'a-22222222.js':'a2'})
    await retainReleaseAssets({outDir:out,site,now,cacheDir,strict:true,log:quiet})
  }
  await run()
  assert.equal(readFileSync(join(cacheDir,name),'utf8'),'a1')
  assert.equal(existsSync(join(cacheDir,'a-22222222.js')),false)
  state.requests.length=0
  await run()
  assert.equal(state.requests.filter(path=>path.startsWith('/assets/')).length,0)
  assert.equal(readFileSync(join(out,'assets',name),'utf8'),'a1')
  writeFileSync(join(cacheDir,name),'bad size')
  state.failFor[name]=9
  await assert.rejects(run,/incomplete/)
  assert.equal(existsSync(join(out,manifestName)),false)
})

test('strict packaging rejects missing or unreadable production manifests',async t=>{
  const root=tempDir(t),out=join(root,'dist')
  const site=await serve(t,{requests:[],manifest:'<html>'})
  build(out,{'a-11111111.js':'a1'})
  await assert.rejects(retainReleaseAssets({outDir:out,site,strict:true,log:quiet}),/not readable/)
})

test('public cache rejects same-size substitutions and keeps the warm path offline for assets',async t=>{
  const {prepare}=await import('../scripts/publishedAssets.mjs')
  const root=tempDir(t),out=join(root,'dist'),cache=join(root,'cache')
  const name='a-11111111.js',now=Date.now(),requests:string[]=[]
  const site=await serve(t,{requests,assets:{[name]:'a1'},manifest:{version:1,files:{[name]:{seen:now,bytes:2}}}})
  async function run(){
    build(out,{'a-22222222.js':'a2'})
    requests.length=0
    await prepare(out,cache,'x'.repeat(32),{site,log:quiet})
    assert.equal(readFileSync(join(out,'assets',name),'utf8'),'a1')
    return requests.filter(path=>path.startsWith('/assets/')).length
  }
  assert.equal(await run(),1)
  assert.equal(await run(),0)
  writeFileSync(join(cache,'assets',name),'xx')
  assert.equal(await run(),1)
})

test('a failed cold fill can resume without approving a partial package',async t=>{
  const {prepare}=await import('../scripts/publishedAssets.mjs')
  const root=tempDir(t),out=join(root,'dist'),cache=join(root,'cache')
  const a='a-11111111.js',b='b-11111111.js',now=Date.now(),requests:string[]=[],logs:string[]=[]
  const failFor={[b]:3}
  const site=await serve(t,{requests,failFor,assets:{[a]:'a1',[b]:'b1'},manifest:{version:1,files:{[a]:{seen:now,bytes:2},[b]:{seen:now,bytes:2}}}})
  const run=()=>prepare(out,cache,'x'.repeat(32),{site,log:line=>logs.push(line),spacingMs:0})
  build(out,{'a-22222222.js':'a2'})
  await assert.rejects(run(),/incomplete/)
  assert.equal(existsSync(join(out,manifestName)),false)
  assert.ok(logs.some(line=>line.includes('503')))
  build(out,{'a-22222222.js':'a2'})
  requests.length=0
  await run()
  assert.deepEqual(requests.filter(path=>path.startsWith('/assets/')),['/assets/'+b])
  assert.equal(readFileSync(join(out,'assets',a),'utf8'),'a1')
})
