// Keep one atomic checkpoint per checkout outside dist. Several worktrees
// can share node_modules, but never a running plan or its output paths.
import {dependencies} from './browserSelection.mjs'
import {createHash} from 'node:crypto'
import {globSync,mkdirSync,readFileSync,renameSync,statSync,writeFileSync} from 'node:fs'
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

// Audited mount/bundle-only checks. Default to the full game for new scenarios.
const isolated=new Set(['changeRequestPanel','chatDelivery','cityConnection','controlInterruptions','mobileMenu'])

// Hash each shared dependency once per invocation, including dirty files.
export function inputKeys(root,build,inputs,names,scripts,http,env=process.env){
  const hashes=new Map()
  function fingerprint(file){
    if(!hashes.has(file)){
      const path=join(root,file)
      hashes.set(file,statSync(path,{throwIfNoEntry:false})?.isFile()?digest(readFileSync(path)):null)
    }
    return [file,hashes.get(file)]
  }
  const settings=Object.keys(env).sort().filter(k=>/^(ZP_|PLAYWRIGHT_|NODE_OPTIONS$|CI$|GAME$|BASE$|LANG$|TZ$|CHROME_BIN$)/.test(k)&&k!=='ZP_WAIT')
  const chrome=[env.ZP_CHROME_PATH,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/opt/google/chrome/chrome','/usr/bin/chromium',env.PROGRAMFILES&&join(env.PROGRAMFILES,'Google/Chrome/Application/chrome.exe')]
    .filter(Boolean).map(path=>[path,statSync(path,{throwIfNoEntry:false})?.mtimeMs])
  const shared=['package.json','pnpm-lock.yaml','tsconfig.json','qa/run.mjs','qa/browserProgress.mjs',
    'qa/browserSelection.mjs','qa/affectedSpecs.mjs','qa/graph/main.go','qa/failure.mjs','qa/schedule.mjs','qa/harness.mjs']
  const key=digest(JSON.stringify([process.version,process.arch,release(),chrome,
    settings.map(k=>[k,env[k]]),shared.map(fingerprint)]))
  const styles=globSync('src/styles/*.css',{cwd:root}).sort()
  const keys={}
  for(const name of names){
    const entry='qa/'+name+'.mjs'
    if(!inputs?.[entry])continue
    const files=dependencies(entry,inputs)
    const component=isolated.has(name)&&files.has('qa/mount.mjs')
    if(component){
      files.add('src/game.css')
      for(const style of styles)files.add(style)
    }
    if(!component&&http(name))files.add('dist/index.html')
    keys[name]=digest(JSON.stringify([key,component?null:build,scripts.get(name),[...files].sort().map(fingerprint)]))
  }
  return {key,keys}
}

export function reusable(previous,keys,names,scripts){
  if(!previous||!keys)return []
  return previous.results.filter(r=>r.status==='pass'&&r.code===0&&names.includes(r.name)&&
    keys[r.name]&&previous.keys?.[r.name]===keys[r.name]&&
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
