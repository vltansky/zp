// Remembers which specs passed on which exact tree, so --affected can skip a
// spec until something it depends on changes. All worktrees share the records.
import {execFileSync} from 'node:child_process'
import {copyFileSync,globSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {selectSpecs} from './affectedSpecs.mjs'

export const bench='qa/gapAudit.bench.ts'
// Several parallel worktrees save incremental passes every 5 s; 200 records
// (~4 MB total) prevent concurrent threads from evicting each other's cache.
const keep=200,runtime=process.version+' '+process.platform
const git=(args,env)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:1<<26,env:{...process.env,...env}}).trimEnd()
const folder=()=>join(resolve(git(['rev-parse','--git-common-dir'])),'zp-passes')

// The id of everything git sees in the working tree, with local edits and new
// files. A private index leaves the real one, and what is staged, alone.
export function treeId(){
  const dir=mkdtempSync(join(tmpdir(),'zp-tree-'))
  try{
    const GIT_INDEX_FILE=join(dir,'index')
    copyFileSync(git(['rev-parse','--git-path','index']),GIT_INDEX_FILE)
    git(['add','-A'],{GIT_INDEX_FILE})
    return git(['write-tree'],{GIT_INDEX_FILE})
  }finally{rmSync(dir,{recursive:true,force:true})}
}

// Git history and ignored folders are not part of the tree id.
export const cacheable=(file,text=readFileSync(file,'utf8'))=>!/['"`]git['"`]|\b(?:dist|references)\//.test(text)

const newest=dir=>globSync(join(dir,'*.json')).map(f=>[f,statSync(f).mtimeMs]).sort((a,b)=>b[1]-a[1]).map(([f])=>f)

const treeDiff=(from,to)=>git(['diff','--no-renames','--name-only','-z',from,to]).split('\0').filter(Boolean)

// Names from `wanted` that passed on an earlier tree and cannot have changed since.
export async function stillPassing(wanted,specs,tree,graph,{dir=folder(),diff=treeDiff}={}){
  const good=new Set()
  let since
  for(const file of newest(dir)){
    if(good.size===wanted.length)break
    let record,changed
    try{
      record=JSON.parse(readFileSync(file,'utf8'))
      if(record.runtime!==runtime)continue
      // Git may have dropped an old tree, then its record proves nothing.
      changed=diff(record.tree,tree)
    }catch{continue}
    // The same tree again says nothing about what was edited.
    if(changed.length)since??=changed
    const passed=new Set(record.passed)
    if(!wanted.some(f=>passed.has(f)&&!good.has(f)))continue
    const again=await selectSpecs(specs,changed,graph),rerun=new Set(again.files)
    if(again.bench)rerun.add(bench)
    for(const f of wanted)if(passed.has(f)&&!rerun.has(f))good.add(f)
  }
  // `since`: files changed after the latest remembered run.
  return {good,since}
}

// `failed` takes back an earlier pass on the same tree.
export function recordPasses(tree,passed,{failed=[],dir=folder()}={}){
  mkdirSync(dir,{recursive:true})
  const file=join(dir,tree+'.json')
  let before=[]
  try{const old=JSON.parse(readFileSync(file,'utf8'));if(old.runtime===runtime)before=old.passed}catch{}
  const temporary=file+'.'+process.pid+'.tmp'
  writeFileSync(temporary,JSON.stringify({runtime,tree,passed:[...new Set([...before,...passed])].filter(f=>!failed.includes(f)).sort()}))
  renameSync(temporary,file)
  for(const old of newest(dir).slice(keep))rmSync(old,{force:true})
}
