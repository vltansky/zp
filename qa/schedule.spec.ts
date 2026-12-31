import {browserLimit,cpuLimit} from './schedule.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'

test('worktrees share CPU and browser capacity without blocking unrelated work',{timeout:90000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-schedule-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const runner=resolve('qa/schedule.mjs'),env={...process.env,TMPDIR:dir,TEMP:dir,TMP:dir,ZP_DAEMON_IDLE_MS:'2000'}
  function start(name:string,kind:string,wait='60',code='setInterval(()=>{},1000)'){
    const cwd=join(dir,name)
    mkdirSync(cwd,{recursive:true})
    const p=spawn(process.execPath,[runner,kind,'-e',code],{cwd,env:{...env,ZP_WAIT:wait}})
    t.after(()=>p.kill())
    let output=''
    p.stderr.on('data',s=>output+=s)
    const done=once(p,'close').then(([code])=>code)
    async function see(text:string){
      while(!output.includes(text)){
        assert.ok(p.exitCode===null&&p.signalCode===null,output)
        await new Promise(r=>setTimeout(r,20))
      }
    }
    return {p,done,see}
  }
  const cpus=Array.from({length:cpuLimit},(_,i)=>start('one'+i,'cpu'))
  await Promise.all(cpus.map(c=>c.see('running')))
  assert.equal(await start('fast','quick','0','process.exit(0)').done,0)
  assert.equal(await start('slow','cpu','0','process.exit(9)').done,75)
  assert.equal(await start('measurement','measured','0','process.exit(9)').done,75)
  const browsers=Array.from({length:browserLimit},(_,i)=>start('browser'+i,'browser'))
  await Promise.all(browsers.map(b=>b.see('qa: running browser')))
  const queued=start('four','exclusive')
  await queued.see('waiting')
  assert.equal(await start('five','browser','0','process.exit(9)').done,75)
  const status=spawnSync(process.execPath,[runner,'status'],{env,encoding:'utf8'})
  assert.equal(status.status,0)
  assert.match(status.stdout,/waiting.*four/)
  assert.match(status.stdout,/running.*one0/)
  for(const b of browsers)b.p.kill()
  for(const c of cpus)c.p.kill()
  assert.equal(await cpus[0].done,143)
  await queued.see('qa: running exclusive')
  assert.equal(await start('parallel','build','0','process.exit(9)').done,75)
  assert.equal(await start('interactive','quick','0','process.exit(0)').done,0)
  assert.equal(await start('two','browser','0','process.exit(9)').done,75)
  queued.p.kill()
  assert.equal(await start('one','cpu','1','process.exit(7)').done,7)
  const tree=start('one','tree')
  await tree.see('running')
  assert.equal(await start('one','build','0','process.exit(9)').done,75)
  assert.equal(await start('two','build','1','process.exit(0)').done,0)
  const delayed=start('one','exclusive','60','process.exit(0)')
  await delayed.see('waiting')
  assert.equal(await start('one','scenario','0','process.exit(0)').done,0)
  tree.p.kill()
  assert.equal(await delayed.done,0)
  // guard drains browsers and locks its own tree, without blocking cpu/build/dom in other worktrees.
  const guard=start('one','guard')
  await guard.see('qa: running guard')
  assert.equal(await start('two','browser','0','process.exit(9)').done,75)
  assert.equal(await start('one','build','0','process.exit(9)').done,75)
  assert.equal(await start('two','cpu','1','process.exit(0)').done,0)
  assert.equal(await start('two','build','1','process.exit(0)').done,0)
  assert.equal(await start('two','dom','1','process.exit(0)').done,0)
  guard.p.kill()
  await guard.done
  // exclusive drains dom jobs so timing benchmarks stay quiet.
  const dom=start('one','dom','60','console.error("dom-ready");setInterval(()=>{},1000)')
  await dom.see('dom-ready')
  assert.equal(await start('two','exclusive','0','process.exit(9)').done,75)
  dom.p.kill()
  await dom.done
})

test('surveys finish a batch, close before yielding and resume in order only under contention',{timeout:20000},t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-turns-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const code=`
    import {acquire,browserTurns} from './qa/schedule.mjs'
    import assert from 'node:assert/strict'
    const rows=Array.from({length:23},(_,i)=>i+1)
    const events=[],seen=[]
    await browserTurns('retailSurvey',rows,async batch=>{
      events.push('open')
      for(const row of batch){
        seen.push(row)
        if(row===1)void acquire('exclusive','short').then(release=>{
          events.push('short')
          release()
        })
      }
      events.push('close '+seen.length)
    })
    assert.deepEqual(seen,rows)
    assert.deepEqual(events,['open','close 10','short','open','close 23'])
    await assert.rejects(browserTurns('retailSurvey',rows,async()=>{throw Error('capture failed')}),/capture failed/)
    process.env.ZP_WAIT='0'
    const release=await acquire('exclusive','baseline')
    await assert.rejects(browserTurns('retailSurvey',rows,async()=>{}),{exitCode:75})
    delete process.env.ZP_QA_TURNS
    await browserTurns('retailSurvey',rows,async batch=>assert.deepEqual([...batch],rows))
    release()
  `
  const result=spawnSync(process.execPath,['--input-type=module','-e',code],{
    env:{...process.env,TMPDIR:dir,TEMP:dir,TMP:dir,ZP_WAIT:'5',ZP_QA_TURNS:'retailSurvey',ZP_DAEMON_IDLE_MS:'2000'},
    timeout:12000,encoding:'utf8',
  })
  assert.equal(result.status,0,result.stderr)
})

test('default admission shares capacity with SQLite worktrees',{timeout:30000},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-mixed-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const env:NodeJS.ProcessEnv={...process.env,TMPDIR:dir,TEMP:dir,TMP:dir,ZP_WAIT:'0',ZP_DAEMON_IDLE_MS:'1000'}
  for(const key of ['ZP_CPU_LIMIT','ZP_SCHEDULE_SQLITE','ZP_SCHEDULE_GO'])delete env[key]
  const runner=resolve('qa/schedule.mjs')
  const holder=spawn(process.execPath,[runner,'cpu','-e','setInterval(()=>{},1000)'],{
    env:{...env,ZP_SCHEDULE_SQLITE:'1'},cwd:dir,
  })
  t.after(()=>holder.kill())
  for await(const chunk of holder.stderr){
    if(!String(chunk).includes('running cpu'))continue
    const contender=spawnSync(process.execPath,[runner,'cpu','-e','process.exit(9)'],{env})
    assert.equal(contender.status,75,String(contender.stderr))
    return
  }
  assert.fail('SQLite worker exited before admission')
})
