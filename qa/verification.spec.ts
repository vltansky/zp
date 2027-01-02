import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync,spawn} from 'node:child_process'
import {cpSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'

test('baseline survives a clean build and compares assertion details',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'zp-baseline-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  const git=(...args:string[])=>execFileSync('git',args,{cwd})
  const qa=join(cwd,'qa')
  mkdirSync(qa)
  for(const f of ['baseline.mjs','failure.mjs','timing.mjs','schedule.mjs','ghWatch.mjs'])cpSync('qa/'+f,join(qa,f))
  writeFileSync(join(qa,'scripts.json'),JSON.stringify({scripts:{probe:{}}}))
  // Streaming hashes the bundle before the first call to openGame.
  writeFileSync(join(qa,'harness.mjs'),`
    import {mkdirSync,writeFileSync} from 'node:fs'
    export function freshStandalone(){
      const dist=new URL('../dist/',import.meta.url)
      mkdirSync(dist,{recursive:true})
      writeFileSync(new URL('Zaporizhzhia.html',dist),'fixture')
    }`)
  const probe=(n:number)=>writeFileSync(join(qa,'probe.mjs'),`import {readFileSync} from 'node:fs';readFileSync('dist/Zaporizhzhia.html');import assert from 'node:assert/strict';assert.equal(${n},0,'ground')`)
  probe(1)
  git('init','-q')
  // Keep both this fixture and its baseline worktree free of background watchers.
  git('config','--local','core.fsmonitor','false')
  git('add','qa')
  git('-c','user.name=QA','-c','user.email=qa@example.invalid','-c','commit.gpgsign=false','commit','-qm','fixture')
  const run=(...args:string[])=>spawnSync(process.execPath,['qa/baseline.mjs','--base','HEAD','probe',...args],{cwd,encoding:'utf8',env:{...process.env,TMPDIR:cwd}})
  const same=run()
  assert.equal(same.status,0,same.stderr+same.stdout)
  for(const label of ['base','head'])assert.match(readFileSync(join(cwd,'dist/qa/baseline/probe',label+'.log'),'utf8'),/AssertionError.*ground/)
  renameSync(join(cwd,'dist'),join(cwd,'old-build'))
  probe(2)
  const changed=run()
  assert.equal(changed.status,2,changed.stderr+changed.stdout)
  assert.match(changed.stderr,/inconclusive/i)
  assert.equal(run('--clean').status,0)
  assert.equal(git('worktree','list').toString().trim().split('\n').length,1)
})

test('only the documented streaming assertion is known',async()=>{
  const {status,signature}=await import('./failure.mjs')
  const entry=JSON.parse(readFileSync('qa/scripts.json','utf8')).scripts.streaming
  const msg='AssertionError [ERR_ASSERTION]: home streaming and upload p99 6.42 ms'
  const report=(renderer:string)=>JSON.stringify({renderer})+'\n'+msg
  assert.equal(status(entry,1,report('ANGLE SwiftShader')), 'known')
  assert.equal(status(entry,1,'{"renderer":\n'+msg),'FAIL')
  assert.equal(status(entry,1,report('Metal')), 'FAIL')
  assert.equal(status(entry,1,report('SwiftShader').replace('home','damba')), 'FAIL')
  assert.equal(status(entry,1,report('SwiftShader')+'\nError: crashed'), 'FAIL')
  assert.equal(status(entry,null,report('SwiftShader')), 'FAIL')
  assert.equal(status(entry,0,''),'fixed')
  assert.equal(signature('Killed'),'')
  assert.equal(signature('Error: ENOENT: missing build'),'')
  assert.notEqual(signature(msg+'\n    at qa/a.mjs:1:2'),signature(msg+'\n    at qa/a.mjs:2:2'))
})

test('timing jobs wait across processes and recover when the owner dies',{timeout:15000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-timing-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const start=(code:string)=>spawn(process.execPath,['--import','./qa/timing.mjs','-e',code],{env:{...process.env,TMPDIR:dir,TEMP:dir,TMP:dir}})
  const first=start('console.log("ready");setInterval(()=>{},1000)')
  t.after(()=>first.kill())
  assert.equal(await Promise.race([once(first.stdout,'data').then(()=>true),once(first,'exit').then(()=>false)]),true)
  const next=start('console.log("finished")')
  t.after(()=>next.kill())
  let waited=false,output=''
  next.stdout.on('data',s=>output+=s)
  const done=once(next,'close')
  for await(const chunk of next.stderr){
    if(String(chunk).includes('waiting')){
      assert.match(String(chunk),new RegExp(String(first.pid)))
      assert.equal(output,'')
      waited=true
      first.kill('SIGKILL')
    }
  }
  assert.equal((await done)[0],0)
  assert.ok(waited)
  assert.match(output,/finished/)
})
