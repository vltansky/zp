// Keep one atomic checkpoint per checkout outside dist, plus a shared
// cross-worktree pass cache keyed by exact input fingerprint.
import {dependencies} from './browserSelection.mjs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,globSync,mkdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {release} from 'node:os'
import {dirname,join,resolve} from 'node:path'

const digest=value=>createHash('sha256').update(value).digest('hex')
export const checkpointPath=root=>join(root,'node_modules/.cache/zp-browser',digest(root)+'.json')

export function sharedPassDir(root){
  try{
    const common=execFileSync('git',['rev-parse','--git-common-dir'],{cwd:root,encoding:'utf8'}).trim()
    return join(resolve(root,common),'zp-browser-passes')
  }catch{
    return join(root,'node_modules/.cache/zp-browser-passes')
  }
}

export function readProgress(file){
  try{
    const record=JSON.parse(readFileSync(file,'utf8'))
    if(record.version===1&&Array.isArray(record.names)&&Array.isArray(record.results))return record
  }catch(error){
    if(error.code!=='ENOENT')console.warn('Cannot read browser checkpoint:',error.message)
  }
}

// Mount-only scripts bundle a slice of src/ directly and never open
// dist/Zaporizhzhia.html, so rebuilding the game does not invalidate them.
const openGameRef=/\b(?:openGame|loadGame|freshStandalone|standalone)\b|Zaporizhzhia\.html|dist\/index/
export function isComponentScript(root,name,files){
  if(!files?.has('qa/mount.mjs'))return false
  const path=join(root,'qa',name+'.mjs')
  if(!existsSync(path))return false
  return !openGameRef.test(readFileSync(path,'utf8'))
}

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
    const component=isComponentScript(root,name,files)
    if(component){
      files.add('src/game.css')
      for(const style of styles)files.add(style)
    }
    if(!component&&http(name))files.add('dist/index.html')
    keys[name]=digest(JSON.stringify([key,component?null:build,scripts.get(name),[...files].sort().map(fingerprint)]))
  }
  return {key,keys}
}

export function recordBrowserPass(dir,name,key,seconds){
  if(!dir||!key)return
  try{
    mkdirSync(dir,{recursive:true})
    const file=join(dir,key+'.json')
    const tmp=file+'.'+process.pid+'.tmp'
    writeFileSync(tmp,JSON.stringify({version:1,name,key,seconds,at:new Date().toISOString()}))
    renameSync(tmp,file)
    const all=globSync(join(dir,'*.json'))
    if(all.length>600){
      const stale=all.map(f=>[f,statSync(f,{throwIfNoEntry:false})?.mtimeMs??0]).sort((a,b)=>b[1]-a[1]).slice(500)
      for(const [f] of stale)rmSync(f,{force:true})
    }
  }catch{}
}

export function reusable(previous,keys,names,scripts,{sharedDir,allowShared=false}={}){
  if(!keys)return []
  const reused=new Map()
  if(previous){
    for(const r of previous.results){
      if(r.status==='pass'&&r.code===0&&names.includes(r.name)&&
        keys[r.name]&&previous.keys?.[r.name]===keys[r.name]&&
        !scripts.get(r.name).timing&&!scripts.get(r.name).manual){
        reused.set(r.name,{...r,reused:true})
      }
    }
  }
  if(allowShared&&sharedDir){
    for(const name of names){
      if(reused.has(name)||!keys[name])continue
      const entry=scripts.get(name)
      if(!entry||entry.timing||entry.manual)continue
      const file=join(sharedDir,keys[name]+'.json')
      if(!existsSync(file))continue
      try{
        const rec=JSON.parse(readFileSync(file,'utf8'))
        if(rec.version===1&&rec.name===name&&rec.key===keys[name]){
          reused.set(name,{name,code:0,seconds:rec.seconds??0,status:'pass',reused:true})
        }
      }catch{}
    }
  }
  return [...reused.values()]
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
