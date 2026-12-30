import {browserLimit} from './schedule.mjs'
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
  const runner=resolve('qa/schedule.mjs'),env={...process.env,TMPDIR:dir,TEMP:dir,TMP:dir}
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
  const cpu=start('one','cpu')
  await cpu.see('running')
  assert.equal(await start('fast','quick','0','process.exit(0)').done,0)
  assert.equal(await start('slow','cpu','0','process.exit(9)').done,75)
  const browsers=Array.from({length:browserLimit},(_,i)=>start('browser'+i,'browser'))
  await Promise.all(browsers.map(b=>b.see('qa: running browser')))
  const queued=start('four','exclusive')
  await queued.see('waiting')
  assert.equal(await start('five','browser','0','process.exit(9)').done,75)
  const status=spawnSync(process.execPath,[runner,'status'],{env,encoding:'utf8'})
  assert.equal(status.status,0)
  assert.match(status.stdout,/waiting.*four/)
  assert.match(status.stdout,/running.*one/)
  for(const b of browsers)b.p.kill()
  await queued.see('qa: running exclusive')
  assert.equal(await start('two','browser','0','process.exit(9)').done,75)
  queued.p.kill()
  cpu.p.kill()
  assert.equal(await cpu.done,143)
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
})
