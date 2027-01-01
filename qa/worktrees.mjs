// Lists worktrees of this repository that lose nothing when removed.
//   pnpm worktrees                 list, changes nothing
//   pnpm worktrees --days 7        count as idle after 7 days instead of 3
//   pnpm worktrees --remove        remove the listed ones, checking each again
// Branches stay. Anything uncertain is kept, and its reason is printed.
import {execFileSync,spawnSync} from 'node:child_process'
import {existsSync,lstatSync,realpathSync,statSync} from 'node:fs'
import {join,sep} from 'node:path'

// Ignored files that a command builds again. `git worktree remove` deletes
// every ignored file without a word, so any other one keeps the worktree:
// references/ holds photos that exist nowhere else.
const rebuilt=/^(node_modules|dist|chat-dist|kpi-dist|\.wix|\.wrangler|\.vite|\.cache|\.qa-baseline|\.DS_Store)(\/|$)|(^|\/)(__pycache__|\.DS_Store|node_modules|\.wrangler)(\/|$)|\.(pyc|tsbuildinfo|log)$/

const git=(dir,...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8',maxBuffer:1<<28,stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_OPTIONAL_LOCKS:'0'}})
const real=path=>{try{return realpathSync(path)}catch{return path}}

export function parse(porcelain){
  return porcelain.split('\0\0').filter(Boolean).map((block,i)=>{
    const fields=new Map(block.split('\0').filter(Boolean).map(l=>[l.split(' ')[0],l.slice(l.indexOf(' ')+1)]))
    return {path:fields.get('worktree'),head:fields.get('HEAD'),branch:fields.get('branch')?.replace('refs/heads/','')??'detached',main:i===0,locked:fields.has('locked')}
  })
}

// Folders where any process works now: an agent, a server or a queued check.
function workingFolders(){
  const {stdout,error}=spawnSync('lsof',['-a','-d','cwd','-Fn'],{encoding:'utf8',maxBuffer:1<<28})
  const folders=(stdout??'').split('\n').filter(l=>l.startsWith('n')).map(l=>l.slice(1))
  // Without this list an open agent would look idle.
  if(error||!folders.length)throw Error('lsof gave no working folders, so busy worktrees cannot be told apart. Nothing was checked.')
  return folders
}

// Why the worktree has to stay, or undefined when nothing would be lost.
export function keep(tree,{busy,here,days,now=Date.now(),upstream='origin/main'}){
  if(tree.main)return 'main checkout'
  if(tree.locked)return 'locked'
  // Landing rebases, so the same change has another SHA in main.
  const unlanded=dir=>git(dir,'cherry',upstream,tree.head).split('\n').filter(l=>l.startsWith('+')).length+git(dir,'rev-list','--merges',upstream+'..'+tree.head).split('\n').filter(Boolean).length
  if(!existsSync(tree.path)){
    // Without a branch this record is the only thing holding its commits.
    const lost=tree.branch==='detached'?unlanded(here):0
    return lost?`folder is gone, ${lost} commits without a branch: ${tree.head.slice(0,9)}`:undefined
  }
  const path=real(tree.path),inside=dir=>dir===path||dir.startsWith(path+sep)
  if(inside(real(here)))return 'current'
  if(busy.some(inside))return 'a process works in it'
  const dir=git(path,'rev-parse','--absolute-git-dir').trim()
  for(const state of ['rebase-merge','rebase-apply','MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','BISECT_LOG'])if(existsSync(join(dir,state)))return 'unfinished '+state
  const used=Math.max(...[path,join(dir,'HEAD'),join(dir,'logs/HEAD')].filter(existsSync).map(f=>statSync(f).mtimeMs))
  const idle=(now-used)/86400_000
  if(idle<days)return `used ${idle.toFixed(1)} days ago`
  const entries=git(path,'status','--porcelain','-z','--ignored','--untracked-files=normal','--no-renames').split('\0').filter(Boolean)
  const edits=entries.filter(e=>!e.startsWith('!! '))
  if(edits.length)return `${edits.length} uncommitted: ${edits[0].slice(3)}`
  const own=entries.map(e=>e.slice(3)).filter(f=>!rebuilt.test(f)&&!lstatSync(join(path,f.replace(/\/$/,''))).isSymbolicLink())
  if(own.length)return 'local files: '+own.slice(0,3).join(', ')
  const missing=unlanded(path)
  if(missing)return `${missing} commits not in ${upstream}`
}

function main(){
  const args=process.argv.slice(2),at=args.indexOf('--days')
  const days=at<0?3:Number(args[at+1])
  const unknown=args.filter((a,i)=>a!=='--remove'&&a!=='--days'&&!(at>=0&&i===at+1))
  if(!(days>=0)||unknown.length){console.error('Usage: pnpm worktrees [--days <number>] [--remove]');return 1}
  const here=process.cwd()
  spawnSync('git',['fetch','-q','origin','main'],{stdio:'inherit'})
  const check=(tree,busy)=>{try{return keep(tree,{busy,here,days})}catch(e){return 'could not check: '+(e.stderr||e.message).trim().split('\n')[0]}}
  const trees=parse(git(here,'worktree','list','--porcelain','-z')),busy=workingFolders(),free=[]
  for(const tree of trees){
    const reason=check(tree,busy)
    if(reason)console.log('keep    '+tree.path+'  '+reason)
    else free.push(tree)
  }
  for(const tree of free)console.log('remove  '+tree.path+'  '+tree.branch+(existsSync(tree.path)?'':', folder is already gone'))
  console.log(`${free.length} of ${trees.length} worktrees can go.`)
  if(!args.includes('--remove')){
    if(free.length)console.log('Nothing was removed. Remove them with: pnpm worktrees --remove'+(at<0?'':' --days '+days))
    return 0
  }
  let failed=0
  for(const tree of free){
    // An agent may have come back while the others were being removed.
    const reason=check(tree,workingFolders())
    if(reason){console.log('kept    '+tree.path+'  '+reason);continue}
    // Without --force git itself refuses a changed worktree.
    const {status,stderr}=spawnSync('git',['worktree','remove',tree.path],{encoding:'utf8'})
    if(status){failed++;console.error('failed  '+tree.path+'  '+stderr.trim())}
    else console.log('removed '+tree.path)
  }
  return failed?1:0
}
if(import.meta.main)process.exitCode=main()
