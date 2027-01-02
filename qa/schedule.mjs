// Keep the same queue across old and new worktrees regardless of Go installation.
// The daemon is opt-in for isolated benchmarks with a separate TMPDIR.
import {DatabaseSync} from 'node:sqlite'
import {availableParallelism,constants,setPriority,tmpdir,totalmem} from 'node:os'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync} from 'node:fs'
import {join,basename,resolve} from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {createConnection} from 'node:net'
import {setTimeout as sleep} from 'node:timers/promises'

const cores=availableParallelism(),memGiB=totalmem()/2**30
const envInt=(name,fallback)=>{
  const v=Number(process.env[name])
  return Number.isSafeInteger(v)&&v>=1?v:fallback
}

// Two renderers consumed nine cores on a twelve-core Mac. Leave headroom
// for interactive work even on hosts with hardware acceleration.
export const browserLimit=envInt('ZP_BROWSER_LIMIT',cores>=16&&memGiB>=32?2:1)
export const domLimit=envInt('ZP_DOM_LIMIT',cores>=8?3:2)
// Let two parallel worktrees run check/specs on 12+ core 32+ GiB hosts;
// single jobs still drain all cpu slots and tree locks serialize same-worktree builds.
export const cpuLimit=envInt('ZP_CPU_LIMIT',cores>=12&&memGiB>=32?2:1)
export const quickLimit=envInt('ZP_QUICK_LIMIT',cores>=8?2:1)
const exclusiveBarrierMs=envInt('ZP_EXCLUSIVE_BARRIER_MS',60_000)

const root=resolve(import.meta.dirname,'..')
const daemonSrc=join(root,'qa/scheduler/main.go')
const cacheDir=join(root,'node_modules/.cache')

let daemonBinCache
function ensureDaemonBinary(){
  if(daemonBinCache!==undefined)return daemonBinCache
  if(process.env.ZP_SCHEDULE_GO!=='1'||process.env.ZP_SCHEDULE_SQLITE==='1'||!existsSync(daemonSrc))return daemonBinCache=null
  const hash=createHash('sha256').update(readFileSync(daemonSrc)).digest('hex').slice(0,16)
  const bin=join(cacheDir,`zp-qa-daemon-${hash}${process.platform==='win32'?'.exe':''}`)
  if(existsSync(bin))return daemonBinCache=bin
  mkdirSync(cacheDir,{recursive:true})
  const tmp=bin+'.'+process.pid+'.tmp'
  const built=spawnSync('go',['build','-o',tmp,daemonSrc],{stdio:'ignore'})
  if(built.status===0&&existsSync(tmp)){
    try{renameSync(tmp,bin)}catch{}
    if(existsSync(bin))return daemonBinCache=bin
  }
  return daemonBinCache=null
}

const sockPath=()=>join(tmpdir(),'zp-qa-'+(process.getuid?.()??'local')+'-v2.sock')

function connectDaemon(path){
  return new Promise((resolveConn,rejectConn)=>{
    const sock=createConnection(path)
    const onErr=err=>{sock.destroy();rejectConn(err)}
    sock.once('error',onErr)
    sock.once('connect',()=>{sock.off('error',onErr);resolveConn(sock)})
  })
}

async function openDaemon(){
  const bin=ensureDaemonBinary()
  if(!bin)return null
  const path=sockPath()
  try{return await connectDaemon(path)}catch{}
  const idleMs=process.env.ZP_DAEMON_IDLE_MS??'30000'
  const child=spawn(bin,[
    '-sock',path,
    '-browser-limit',String(browserLimit),
    '-dom-limit',String(domLimit),
    '-cpu-limit',String(cpuLimit),
    '-quick-limit',String(quickLimit),
    '-idle-ms',idleMs,
  ],{stdio:'ignore',detached:true})
  child.unref()
  for(let i=0;i<50;i++){
    await sleep(10)
    try{return await connectDaemon(path)}catch{}
  }
  return null
}

async function daemonAcquire(sock,kind,label,tree,limitSec){
  return new Promise((resolveGrant,rejectGrant)=>{
    let buf='',waited=false,settled=false
    const cleanup=()=>{
      sock.off('data',onData);sock.off('error',onError);sock.off('close',onClose)
    }
    const onError=err=>{
      if(settled)return
      settled=true;cleanup();sock.destroy();rejectGrant(err)
    }
    const onClose=()=>{
      if(settled)return
      settled=true;cleanup()
      rejectGrant(Object.assign(Error('QA scheduler disconnected before granting '+label),{exitCode:75}))
    }
    const onData=chunk=>{
      buf+=chunk.toString('utf8')
      for(let nl;(nl=buf.indexOf('\n'))>=0;){
        const line=buf.slice(0,nl);buf=buf.slice(nl+1)
        if(!line)continue
        const msg=JSON.parse(line)
        if(msg.event==='waiting'){
          waited=true
          console.error(msg.text)
        }else if(msg.event==='granted'){
          settled=true;cleanup()
          if(waited||!['scenario','measured','dom'].includes(kind))
            console.error('qa: running '+kind+' '+label+' PID '+process.pid+' '+basename(tree))
          // Hold socket open until release() or process exit; OS closes fd on SIGKILL.
          sock.unref()
          const release=()=>{process.off('exit',release);sock.destroy()}
          process.once('exit',release)
          resolveGrant(release)
          return
        }else if(msg.event==='timeout'){
          settled=true;cleanup();sock.destroy()
          rejectGrant(Object.assign(Error(msg.error),{exitCode:75}))
          return
        }
      }
    }
    sock.on('data',onData);sock.on('error',onError);sock.on('close',onClose)
    sock.write(JSON.stringify({op:'acquire',pid:process.pid,kind,tree,label,waitMs:Math.round(limitSec*1000)})+'\n')
  })
}

async function daemonStatus(){
  const path=sockPath()
  if(!existsSync(path))return ''
  let sock
  try{sock=await connectDaemon(path)}catch{return ''}
  return new Promise(resolveStatus=>{
    let buf=''
    sock.on('data',chunk=>{
      buf+=chunk.toString('utf8')
      const nl=buf.indexOf('\n')
      if(nl>=0){
        sock.destroy()
        try{resolveStatus(JSON.parse(buf.slice(0,nl)).text??'')}catch{resolveStatus('')}
      }
    })
    sock.on('error',()=>resolveStatus(''))
    sock.on('close',()=>resolveStatus(''))
    sock.write(JSON.stringify({op:'status'})+'\n')
  })
}

// Production queue, also shared with worktrees without Go.
let db
function transaction(fn){
  if(!db){
    db=new DatabaseSync(join(tmpdir(),'zp-qa-'+(process.getuid?.()??'local')+'-v1.sqlite'))
    db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY AUTOINCREMENT,pid INTEGER,kind TEXT,tree TEXT,label TEXT,since INTEGER,running INTEGER)')
  }
  db.exec('BEGIN IMMEDIATE')
  try{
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

const single=new Set(['exclusive','measured','guard'])
const exclusiveTiming=new Set(['exclusive','measured'])
const cpu=new Set(['cpu','build','standalone','exclusive','measured'])
const dist=new Set(['build','standalone','tree','browser','exclusive','guard'])
const chrome=new Set(['browser','exclusive','scenario','measured','guard'])
function describe(row){
  return (row.running?'running':'waiting')+' PID '+row.pid+' '+row.kind+' '+row.tree+' '+row.label+' '+Math.floor((Date.now()-row.since)/1000)+'s'
}

function blockers(job,rows){
  const now=Date.now()
  // A waiting exclusive/measured benchmark holds a drain barrier briefly so it gets
  // a turn, then yields to unrelated work instead of starving builds for 15 minutes.
  const staleExclusiveWaiter=r=>!r.running&&exclusiveTiming.has(r.kind)&&now-r.since>exclusiveBarrierMs
  const others=rows.filter(r=>r.id!==job.id&&(r.running||(r.id<job.id&&!staleExclusiveWaiter(r))))
  const conflicts=[]
  if(job.kind==='quick'){
    const quicks=others.filter(r=>r.kind==='quick')
    if(quicks.length>=quickLimit)conflicts.push(...quicks)
  }
  if(job.kind==='dom'){
    const doms=others.filter(r=>r.kind==='dom')
    if(doms.length>=domLimit)conflicts.push(...doms)
    conflicts.push(...others.filter(r=>exclusiveTiming.has(r.kind)))
  }
  if(exclusiveTiming.has(job.kind)){
    conflicts.push(...others.filter(r=>r.kind==='dom'))
  }
  if(job.kind==='tree')conflicts.push(...others.filter(r=>r.kind==='tree'&&r.tree===job.tree))
  if(cpu.has(job.kind)){
    const cpus=others.filter(r=>cpu.has(r.kind))
    if((single.has(job.kind)&&cpus.length)||cpus.length>=cpuLimit||cpus.some(r=>single.has(r.kind)))conflicts.push(...cpus)
  }
  if(chrome.has(job.kind)){
    const browsers=others.filter(r=>chrome.has(r.kind))
    if((single.has(job.kind)&&browsers.length)||browsers.length>=browserLimit||browsers.some(r=>single.has(r.kind)))conflicts.push(...browsers)
  }
  return [...new Set(conflicts)]
}

async function sqliteAcquire(kind,label,tree,limit){
  const since=Date.now()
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
  if(last||!['scenario','measured','dom'].includes(kind))console.error('qa: running '+kind+' '+label+' PID '+process.pid+' '+basename(tree))
  return release
}

let localChromeWaiters=0
export function queueSnapshot(){
  try{
    const rows=transaction(r=>r)
    const running=rows.filter(r=>r.running)
    const waiting=rows.filter(r=>!r.running)
    return {
      running:running.length,
      waiting:waiting.length,
      busyCpu:running.filter(r=>cpu.has(r.kind)).length>=cpuLimit,
      busyBrowser:running.filter(r=>chrome.has(r.kind)).length>=browserLimit,
      hasExclusive:rows.some(r=>exclusiveTiming.has(r.kind)),
    }
  }catch{
    return {running:0,waiting:0,busyCpu:false,busyBrowser:false,hasExclusive:false}
  }
}

export async function acquire(kind,label){
  const tree=process.cwd(),limit=Number(process.env.ZP_WAIT??(exclusiveTiming.has(kind)?120:900))
  if(!Number.isFinite(limit)||limit<0)throw Error('ZP_WAIT must be nonnegative seconds')
  if(kind!=='quick'&&kind!=='dom'&&!dist.has(kind)&&!chrome.has(kind)&&!cpu.has(kind))throw Error('Unknown QA resource '+kind)
  const isChrome=chrome.has(kind)
  if(isChrome)localChromeWaiters++
  try{
    const sock=await openDaemon()
    if(sock)return await daemonAcquire(sock,kind,label,tree,limit)
    return await sqliteAcquire(kind,label,tree,limit)
  }finally{if(isChrome)localChromeWaiters--}
}

function chromeWaiting(){
  if(localChromeWaiters>0)return true
  if(ensureDaemonBinary())return existsSync(sockPath()+'.wait')
  return transaction(jobs=>jobs.some(j=>!j.running&&chrome.has(j.kind)))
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
      if(index<rows.length&&index%10===0&&chromeWaiting())return
    }
  }
  while(index<rows.length){
    const release=await acquire('scenario',label)
    // visit awaits browser.close() before another renderer may enter.
    try{await visit(batch())}finally{release()}
  }
}

async function command(args,nice=false){
  const group=process.platform!=='win32'
  const child=spawn(process.execPath,args,{stdio:'inherit',detached:group})
  // Background CPU/build jobs yield to interactive apps and Chrome frames under load.
  if(nice&&child.pid)try{setPriority(child.pid,10)}catch{}
  const signals=['SIGINT','SIGTERM','SIGHUP']
  let timer
  function stop(signal){
    try{if(group)process.kill(-child.pid,signal);else child.kill(signal)}
    catch(e){if(e.code!=='ESRCH')throw e}
    if(!timer)timer=setTimeout(()=>stop('SIGKILL'),5000).unref()
  }
  for(const signal of signals)process.on(signal,stop)
  try{
    return await new Promise((resolveExit,reject)=>{
      child.once('error',reject)
      child.once('exit',(code,signal)=>resolveExit(code??128+constants.signals[signal]))
    })
  }finally{
    clearTimeout(timer)
    for(const signal of signals)process.off(signal,stop)
  }
}

// A new worktree has no dependencies, and every command here needs them. Two
// commands started together must not install twice, so the tree lock covers it.
export async function install(){
  const ready=()=>existsSync(join(root,'node_modules/.modules.yaml'))
  if(ready()||!existsSync(join(root,'pnpm-lock.yaml')))return 0
  const release=await acquire('tree','install')
  try{
    if(ready())return 0
    console.error('qa: node_modules is missing in '+root+', running pnpm install --frozen-lockfile')
    const {status,error}=spawnSync('pnpm',['install','--frozen-lockfile'],{cwd:root,stdio:['ignore',2,2]})
    if(error)throw error
    if(status)console.error('qa: pnpm install failed, the command did not run')
    return status??1
  }finally{release()}
}

async function main(){
  const [resource,...args]=process.argv.slice(2)
  const near=['qa/check.mjs','qa/specs.mjs'].includes(args[0])&&args.includes('--near')
  const kind=near?'quick':resource
  if(kind==='quick')process.env.GOMAXPROCS??='2'
  if(kind==='status'){
    const text=ensureDaemonBinary()?await daemonStatus():transaction(rows=>rows.map(describe).join('\n'))
    console.log(text||'QA queue empty')
    return 0
  }
  const missing=await install()
  if(missing)return missing
  const dry=args[0]==='qa/specs.mjs'&&args.includes('--dry')
  const label=basename(args[0]==='--import'?args[2]:args[0])
  const tree=!dry&&dist.has(kind)?await acquire('tree',label):undefined
  const release=!dry&&kind!=='tree'?await acquire(kind,label):undefined
  const background=cpu.has(kind)&&!single.has(kind)||kind==='quick'
  try{
    if(kind==='build'&&args[0]==='build.mjs'){
      const code=await command(['node_modules/vite/bin/vite.js','build'],background)
      if(code)return code
    }
    return await command(args,background)
  }finally{release?.();tree?.()}
}
if(import.meta.main){
  try{process.exitCode=await main()}
  catch(e){if(e.exitCode!==75)throw e;console.error(e.message);process.exitCode=75}
}
