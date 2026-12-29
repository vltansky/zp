// Compare trusted local game code with a snapshot of origin/main. No browser or build.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {mkdir,mkdtemp,readFile,rename,rm,symlink,writeFile} from 'node:fs/promises'
import {tmpdir,cpus} from 'node:os'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {scenario} from './scenarios.mjs'

// Separate V8 processes prevent the second copy of the game from invalidating
// the first one's optimized call sites. Both use the same installed packages.
function measure(dir,name){
  const script="import {measure} from './skills/zp-reel/physics.mjs'; console.log(JSON.stringify(await measure(...process.argv.slice(1))))"
  return JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',script,dir,name],{cwd:root,encoding:'utf8'}))
}

const root=resolve(import.meta.dirname,'../..')
const {values:args}=parseArgs({options:{scenario:{type:'string'},compare:{type:'string'},fresh:{type:'boolean'},out:{type:'string'}}})
const name=scenario(args.scenario).name
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
const host={node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0].model}
const report={name,host,units:'ms per 60-step run',head:git('rev-parse','HEAD'),
  dirty:!!git('status','--porcelain','--','src','data','package.json','pnpm-lock.yaml')}
if(args.compare){
  const ref=args.compare==='main'?'origin/main':args.compare
  const sha=git('rev-parse','--verify','--end-of-options',ref+'^{commit}')
  const digest=createHash('sha256').update(JSON.stringify({host,name,sha,root}))
  for(const file of [import.meta.filename,join(import.meta.dirname,'physics.mjs'),join(import.meta.dirname,'scenarios.mjs'),join(root,'pnpm-lock.yaml')])
    digest.update(readFileSync(file))
  const cache=git('rev-parse','--path-format=absolute','--git-path','zp-physics')
  const file=join(cache,digest.digest('hex')+'.json')
  const saved=!args.fresh&&await readFile(file,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e})
  let result
  if(saved)result=JSON.parse(saved)
  else{
    const dir=await mkdtemp(join(tmpdir(),'zp-physics-'))
    try{
      const archive=join(dir,'snapshot.tar')
      execFileSync('git',['archive','--output='+archive,sha,'src','data','package.json'],{cwd:root})
      execFileSync('tar',['-xf',archive,'-C',dir])
      await symlink(join(root,'node_modules'),join(dir,'node_modules'),'junction')
      result=measure(dir,name)
      await mkdir(cache,{recursive:true})
      const temp=file+'.'+process.pid
      await writeFile(temp,JSON.stringify(result))
      await rename(temp,file)
    }finally{await rm(dir,{recursive:true,force:true})}
  }
  report.baseline={ref,sha,cached:!!saved,...result}
}
report.current=measure(root,name)
if(report.baseline)report.deltaMs=Object.fromEntries(['p50Ms','p95Ms'].map(k=>[k,report.current[k]-report.baseline[k]]))
const json=JSON.stringify(report,null,2)
console.log(json)
if(args.out)await writeFile(args.out,json+'\n')
