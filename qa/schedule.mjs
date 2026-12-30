// One queue per machine user, shared by independent checkouts. Only admission
// is transactional. No SQLite transaction stays open while a command runs.
import {DatabaseSync} from 'node:sqlite'
import {availableParallelism,constants,tmpdir,totalmem} from 'node:os'
import {join,basename} from 'node:path'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'

// Two software renderers alone used nine cores on a twelve-core Mac.
// Reserve headroom for one test suite and interactive work.
export const browserLimit=availableParallelism()>=16&&totalmem()>=32*2**30?2:1

let db
function transaction(fn){
  if(!db){
    db=new DatabaseSync(join(tmpdir(),'zp-qa-'+(process.getuid?.()??'local')+'-v1.sqlite'))
    db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY AUTOINCREMENT,pid INTEGER,kind TEXT,tree TEXT,label TEXT,since INTEGER,running INTEGER)')
  }
  db.exec('BEGIN IMMEDIATE')
  try{
    // SIGKILL bypasses JS cleanup. Never expire a live job just because a
    // survey took longer than expected: it may still be reading dist.
    const rows=db.prepare('SELECT * FROM jobs ORDER BY id').all().filter(row=>{
      try{process.kill(row.pid,0);return true}
      catch(e){
        if(e.code!=='ESRCH')throw e
        db.prepare('DELETE FROM jobs WHERE id=?').run(row.id)
        return false
      }
    })
    const result=fn(rows)
    db.exec('COMMIT')
    return result
  }catch(e){db.exec('ROLLBACK');throw e}
}

// Measurements share the heavy CPU slot with builds and full suites.
// Acquire both resources atomically so neither waits holding the other.
const single=new Set(['exclusive','measured'])
const cpu=new Set(['cpu','build','standalone',...single])
const dist=new Set(['build','standalone','tree','browser','exclusive'])
const chrome=new Set(['browser','exclusive','scenario','measured'])
function describe(row){
  return (row.running?'running':'waiting')+' PID '+row.pid+' '+row.kind+' '+row.tree+' '+row.label+' '+Math.floor((Date.now()-row.since)/1000)+'s'
}

// Respect earlier requests for the same resource, including an exclusive
// measurement behind a short probe. Unrelated worktrees can pass a blocked build.
function blockers(job,rows){
  const others=rows.filter(r=>r.id!==job.id&&(r.running||r.id<job.id))
  const conflicts=others.filter(r=>job.kind==='quick'&&r.kind==='quick'||
    job.kind==='tree'&&r.kind==='tree'&&r.tree===job.tree||
    cpu.has(job.kind)&&cpu.has(r.kind))
  if(chrome.has(job.kind)){
    const browsers=others.filter(r=>chrome.has(r.kind))
    if(single.has(job.kind)||browsers.length>=browserLimit||browsers.some(r=>single.has(r.kind)))conflicts.push(...browsers)
  }
  return [...new Set(conflicts)]
}

export async function acquire(kind,label){
  const tree=process.cwd(),since=Date.now(),limit=Number(process.env.ZP_WAIT??900)
  if(!Number.isFinite(limit)||limit<0)throw Error('ZP_WAIT must be nonnegative seconds')
  if(kind!=='quick'&&!dist.has(kind)&&!chrome.has(kind)&&!cpu.has(kind))throw Error('Unknown QA resource '+kind)
  const id=transaction(()=>db.prepare('INSERT INTO jobs(pid,kind,tree,label,since,running) VALUES(?,?,?,?,?,0)').run(process.pid,kind,tree,label,since).lastInsertRowid)
  const release=()=>{
    process.off('exit',release)
    db.prepare('DELETE FROM jobs WHERE id=?').run(id)
  }
  process.once('exit',release)
  let last='',next=0
  for(;;){
    const blocked=transaction(rows=>{
      const pending=blockers({id,kind,tree},rows)
      if(!pending.length)db.prepare('UPDATE jobs SET running=1,since=? WHERE id=?').run(Date.now(),id)
      return pending
    })
    if(!blocked.length)break
    const ids=blocked.map(r=>r.id).join(',')
    if(ids!==last||Date.now()>=next){
      console.error('qa: waiting for '+blocked.map(describe).join(', '))
      last=ids;next=Date.now()+30000
    }
    if(Date.now()-since>=limit*1000){
      release()
      throw Object.assign(Error('QA busy, '+label+' did not start. Check pnpm qa:status and retry.'),{exitCode:75})
    }
    await sleep(250)
  }
  if(last||!['scenario','measured'].includes(kind))console.error('qa: running '+kind+' '+label+' PID '+process.pid+' '+basename(tree))
  return release
}

// The runner keeps the worktree locked across turns. Standalone scripts
// and baseline comparisons keep their caller's original browser ownership.
export async function browserTurns(label,rows,visit){
  if(process.env.ZP_QA_TURNS!==label)return visit(rows)
  let index=0
  function* batch(){
    while(index<rows.length){
      yield rows[index++]
      // Ten storefronts take about 26 s. Keep a warm page when nobody
      // needs Chrome, including through the last partial batch.
      if(index<rows.length&&index%10===0&&transaction(jobs=>jobs.some(j=>!j.running&&chrome.has(j.kind))))return
    }
  }
  while(index<rows.length){
    const release=await acquire('scenario',label)
    // visit awaits browser.close() before another renderer may enter.
    try{await visit(batch())}finally{release()}
  }
}

async function command(args){
  // The worker group includes Vite, esbuild and test children. Keep the slot
  // until the worker exits, forwarding cancellation even outside a terminal.
  const group=process.platform!=='win32'
  const child=spawn(process.execPath,args,{stdio:'inherit',detached:group})
  const signals=['SIGINT','SIGTERM','SIGHUP']
  let timer
  function stop(signal){
    try{if(group)process.kill(-child.pid,signal);else child.kill(signal)}
    catch(e){if(e.code!=='ESRCH')throw e}
    if(!timer)timer=setTimeout(()=>stop('SIGKILL'),5000).unref()
  }
  for(const signal of signals)process.on(signal,stop)
  try{
    return await new Promise((resolve,reject)=>{
      child.once('error',reject)
      child.once('exit',(code,signal)=>resolve(code??128+constants.signals[signal]))
    })
  }finally{
    clearTimeout(timer)
    for(const signal of signals)process.off(signal,stop)
  }
}

async function main(){
  const [resource,...args]=process.argv.slice(2)
  // A focused edit must not queue behind twelve complete test suites.
  const near=['qa/check.mjs','qa/specs.mjs'].includes(args[0])&&args.includes('--near')
  const kind=near?'quick':resource
  if(kind==='quick')process.env.GOMAXPROCS??='2'
  if(kind==='status'){
    console.log(transaction(rows=>rows.map(describe).join('\n'))||'QA queue empty')
    return 0
  }
  const dry=args[0]==='qa/specs.mjs'&&args.includes('--dry')
  const label=basename(args[0]==='--import'?args[2]:args[0])
  // Claim the worktree first. Otherwise a waiting guard can starve the
  // scenarios of the very QA run that must finish before it may start.
  const tree=!dry&&dist.has(kind)?await acquire('tree',label):undefined
  const release=!dry&&kind!=='tree'?await acquire(kind,label):undefined
  try{
    // Vite clears dist. Keep both build stages under the same worktree lock.
    if(kind==='build'&&args[0]==='build.mjs'){
      const code=await command(['node_modules/vite/bin/vite.js','build'])
      if(code)return code
    }
    return await command(args)
  }finally{release?.();tree?.()}
}
if(import.meta.main){
  try{process.exitCode=await main()}
  catch(e){if(e.exitCode!==75)throw e;console.error(e.message);process.exitCode=75}
}
