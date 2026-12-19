// Runs one QA script on a base commit and on the working copy, then diffs
// what they printed and wrote, so a change in numbers or a new failure is
// told apart from one that was already on main.
//   pnpm qa:baseline roads                 base origin/main, manifest args
//   pnpm qa:baseline --base HEAD~1 perf -- run --out {out}
//   pnpm qa:baseline --clean               remove the base checkout
// The base checkout is kept in dist/qa/baseline-tree and moved to the base
// commit on each run, so only the first run pays for the checkout and build.
import {execFileSync,spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createWriteStream,existsSync} from 'node:fs'
import {mkdir,readdir,readFile,symlink,writeFile} from 'node:fs/promises'
import {dirname,join,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const tree=join(root,'dist/qa/baseline-tree')
const git=(args,cwd=root)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim()
const argv=process.argv.slice(2)
const split=argv.indexOf('--')
const own=split<0?argv:argv.slice(0,split)
const extra=split<0?undefined:argv.slice(split+1)
const flag=name=>{const i=own.indexOf('--'+name);if(i<0)return;own.splice(i,1);return true}
const value=name=>{const i=own.indexOf('--'+name);if(i<0)return;return own.splice(i,2)[1]}

if(flag('clean')){
  if(existsSync(tree))git(['worktree','remove','--force',tree])
  console.log('Removed '+relative(root,tree))
  process.exit(0)
}
const ref=value('base')??'origin/main'
const serial=flag('serial')
const [name]=own
const manifest=JSON.parse(await readFile(join(root,'qa/scripts.json'),'utf8'))
const entry=manifest.scripts[name]
if(!entry){console.error(`Usage: node qa/baseline.mjs [--base ref] [--serial] <script> [-- args]\nUnknown script "${name??''}"; see pnpm qa for the list.`);process.exit(2)}

const sha=git(['rev-parse','--verify',ref+'^{commit}'])
if(!existsSync(tree)){
  git(['worktree','add','--detach',tree,sha])
  // Same dependencies as here; a lockfile change between the two is reported below.
  await symlink(join(root,'node_modules'),join(tree,'node_modules'))
}else git(['checkout','--detach','--force',sha],tree)
try{git(['diff','--quiet',sha,'--','pnpm-lock.yaml'])}catch{console.log('pnpm-lock.yaml differs from base; the base uses this node_modules')}
if(!existsSync(join(tree,'qa',name+'.mjs'))){console.error(`qa/${name}.mjs is not on ${ref}; nothing to compare.`);process.exit(2)}

const out=join('dist/qa/baseline',name)
await mkdir(join(root,out),{recursive:true})
const args=(extra??entry.args??[]).map(a=>a.replace('{out}',join('dist/qa',name)).replace('{game}','dist/Zaporizhzhia.html'))

function run(label,cwd){
  const log=join(root,out,label+'.log')
  const started=Date.now()
  return new Promise(done=>{
    const stream=createWriteStream(log)
    const child=spawn(process.execPath,[join('qa',name+'.mjs'),...args],{cwd,stdio:['ignore','pipe','pipe']})
    child.stdout.pipe(stream,{end:false})
    child.stderr.pipe(stream,{end:false})
    child.on('close',async code=>{
      await new Promise(r=>stream.end(r))
      done({label,code,seconds:Math.round((Date.now()-started)/1000),log,dir:join(cwd,'dist/qa',name)})
    })
  })
}

// Timing scripts share one GPU, so they run one after the other.
console.log(`${name}: ${ref} (${sha.slice(0,9)}) vs working copy`)
const runs=serial||entry.timing
  ?[await run('base',tree),await run('head',root)]
  :await Promise.all([run('base',tree),run('head',root)])
for(const r of runs)console.log(`${r.label.padEnd(5)} exit ${r.code}  ${String(r.seconds).padStart(4)}s  ${relative(root,r.log)}`)

async function files(dir){
  const found=new Map()
  async function walk(d){
    for(const e of await readdir(d,{withFileTypes:true}).catch(()=>[])){
      const p=join(d,e.name)
      if(e.isDirectory())await walk(p)
      else found.set(relative(dir,p),createHash('sha256').update(await readFile(p)).digest('hex'))
    }
  }
  await walk(dir)
  return found
}
const [before,after]=await Promise.all(runs.map(r=>files(r.dir)))
const changed=[...new Set([...before.keys(),...after.keys()])].sort().filter(f=>before.get(f)!==after.get(f))
if(before.size||after.size){
  console.log(`\nOutput files: ${changed.length} of ${new Set([...before.keys(),...after.keys()]).size} differ`)
  for(const f of changed)console.log(`  ${!before.has(f)?'new    ':!after.has(f)?'gone   ':'changed'} ${f}`)
  if(changed.length)console.log(`  base: ${relative(root,runs[0].dir)}\n  head: ${relative(root,runs[1].dir)}`)
}

// Harness status lines (rebuilds, server starts) differ by setup, not by result.
const compared=await Promise.all(runs.map(async r=>{
  const path=r.log.replace(/\.log$/,'.cmp')
  await writeFile(path,(await readFile(r.log,'utf8')).split('\n').filter(l=>!/^qa\/(harness|servers):/.test(l)).join('\n'))
  return path
}))
// Word diff keeps a changed number on its own line, next to the label it belongs to.
const diff=spawn('git',['diff','--no-index','--word-diff=plain','--unified=1',...compared],{cwd:root,stdio:['ignore','pipe','inherit']})
let text=''
for await(const chunk of diff.stdout)text+=chunk
const body=text.split('\n').filter(l=>!/^(diff |index |--- |\+\+\+ )/.test(l)).join('\n').trim()
console.log(body?'\nOutput diff (base [-..-], head {+..+}):\n'+body:'\nPrinted output is identical.')
const [base,head]=runs.map(r=>r.code===0)
console.log('\n'+(base===head?(base?'Both pass.':'Both fail: the failure is already on '+ref+'.'):base?'Regression: passes on '+ref+', fails here.':'Fixed: fails on '+ref+', passes here.'))
process.exitCode=!head&&base?1:0
