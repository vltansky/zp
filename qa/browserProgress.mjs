// Keep one atomic checkpoint per checkout outside dist. Several worktrees
// can share node_modules, but never a running plan or its output paths.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,renameSync,statSync,writeFileSync} from 'node:fs'
import {release} from 'node:os'
import {dirname,join} from 'node:path'

const digest=value=>createHash('sha256').update(value).digest('hex')
export const checkpointPath=root=>join(root,'node_modules/.cache/zp-browser',digest(root)+'.json')

export function readProgress(file){
  try{
    const record=JSON.parse(readFileSync(file,'utf8'))
    if(record.version===1&&Array.isArray(record.names)&&Array.isArray(record.results))return record
  }catch(error){
    if(error.code!=='ENOENT')console.warn('Cannot read browser checkpoint:',error.message)
  }
}

// Include runtime-read fixtures as well as imports. A rebase with identical
// inputs is safe. The Git commit alone misses unstaged and untracked files.
export function inputKey(root,build,env=process.env){
  const settings=Object.keys(env).sort().filter(k=>/^(ZP_|PLAYWRIGHT_|NODE_OPTIONS$|CI$|GAME$|BASE$|LANG$|TZ$|CHROME_BIN$)/.test(k)&&k!=='ZP_WAIT')
  const chrome=[env.ZP_CHROME_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/opt/google/chrome/chrome','/usr/bin/chromium',env.PROGRAMFILES&&join(env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe')]
    .filter(Boolean).map(path=>[path,statSync(path,{throwIfNoEntry:false})?.mtimeMs])
  const web=join(root,'dist/index.html')
  const index=statSync(web,{throwIfNoEntry:false})?.isFile()?digest(readFileSync(web)):null
  const hash=createHash('sha256').update(JSON.stringify([build,index,process.version,process.arch,release(),chrome,settings.map(k=>[k,env[k]])]))
  const paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8',maxBuffer:1<<24})
  for(const file of new Set(paths.split('\0').sort())){
    if(!file||/^(docs|adr|skills)\//.test(file)||file.endsWith('.md'))continue
    const path=join(root,file)
    if(statSync(path,{throwIfNoEntry:false})?.isFile())hash.update(file+'\0'+digest(readFileSync(path)))
  }
  return hash.digest('hex')
}

export function reusable(previous,key,names,scripts){
  if(!key||previous?.key!==key)return []
  return previous.results.filter(r=>r.status==='pass'&&r.code===0&&names.includes(r.name)&&
    !scripts.get(r.name).timing&&!scripts.get(r.name).manual).map(r=>({...r,reused:true}))
}

// Synchronous replacement serializes completions from parallel workers. A
// crash can lose the current scenario but never half of a JSON document.
export function saveProgress(file,record){
  mkdirSync(dirname(file),{recursive:true})
  const tmp=file+'.'+process.pid+'.tmp'
  writeFileSync(tmp,JSON.stringify({version:1,at:new Date().toISOString(),...record},null,1))
  renameSync(tmp,file)
}

// Previous runtimes are estimates, never evidence of a pass. Approximate
// worker loads separately from the serial timing phase and queue delays.
export function remainingWork(pending,durations,scripts,jobs){
  const loads=Array(jobs).fill(0)
  let timed=0,unknown=0
  for(const name of pending){
    const seconds=durations[name]
    if(!Number.isFinite(seconds)){unknown++;continue}
    if(scripts.get(name).timing)timed+=seconds
    else loads[loads.indexOf(Math.min(...loads))]+=seconds
  }
  return {seconds:timed+Math.max(...loads),unknown}
}
