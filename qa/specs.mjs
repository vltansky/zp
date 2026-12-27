import {globSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {run} from 'node:test'
import {spec} from 'node:test/reporters'
import {pipeline} from 'node:stream/promises'
import {spawnSync} from 'node:child_process'
import {changedFiles,selectSpecs} from './affectedSpecs.mjs'

export async function suite(name){
  // The parent passes the selected members only. Direct suite runs still
  // discover all fixture users, in the same deterministic registration order.
  const groups=process.env.ZP_TEST_GROUPS?new Map(JSON.parse(process.env.ZP_TEST_GROUPS)):partition(all()).groups
  for(const file of groups.get(name))await import('../'+file)
}

const all=()=>globSync('qa/*.spec.ts').sort()
function partition(files){
  // Only explicit fixture consumers share a process.
  const groups=new Map([['survey',[]],['packed',[]]])
  const isolated=[]
  for(const file of files){
    const source=readFileSync(file,'utf8')
    const group=/^import \{(survey|packed)World\} from '\.\/\1World\.ts'/m.exec(source)
    if(group)groups.get(group[1]).push(file)
    else isolated.push(file)
  }
  return {groups,isolated}
}

async function execute(selected){
  const {groups,isolated}=partition(selected)
  // The CLI sorts globs alphabetically, leaving traffic and transit running
  // after other workers finish. The programmatic runner honors this file order.
  const long=new Set(['qa/traffic.spec.ts','qa/transit.spec.ts','qa/curbTrade.spec.ts','qa/coverageRuntime.spec.ts'])
  const suites=[...groups].filter(([,members])=>members.length).map(([name])=>'qa/'+name+'.suite.mjs')
  process.env.ZP_TEST_GROUPS=JSON.stringify([...groups])
  const files=[...isolated.filter(f=>long.has(f)),...suites,...isolated.filter(f=>!long.has(f))]
  // Node invalidates compiled modules when source or runtime changes. Workers still get fresh state.
  process.env.NODE_COMPILE_CACHE??='node_modules/.cache/node-tests'
  // Pack once per invocation. A private directory keeps simultaneous worktrees
  // independent and the reporter waits for all readers before cleanup.
  const dir=mkdtempSync(join(tmpdir(),'zp-specs-'))
  try{
    // Small selections can read directly without paying for a city they may never use.
    if(groups.get('packed').length||isolated.filter(file=>readFileSync(file,'utf8').includes('packedCity')).length>1){
      const {packedJson}=await import('./packedCity.ts')
      const path=join(dir,'city.json')
      writeFileSync(path,packedJson(),{mode:0o400})
      process.env.ZP_TEST_PACKED_JSON=path
    }
    const tests=run({files,concurrency:4})
    tests.on('test:fail',()=>{process.exitCode=1})
    await pipeline(tests,new spec(),process.stdout,{end:false})
  }finally{rmSync(dir,{recursive:true,force:true})}
}

if(import.meta.main){
  const args=process.argv.slice(2).filter(arg=>arg!=='--dry')
  const [option,base='origin/main']=args
  if(args.length&&(option!=='--affected'||args.length>2||base.startsWith('-')))throw Error('Usage: pnpm test [--affected [base]] [--dry]')
  const specs=all()
  const plan=option?await selectSpecs(specs,changedFiles(base)):{files:specs,bench:true}
  console.log(`Selected ${plan.files.length}/${specs.length} specs${plan.bench?' + gapAudit':''}${plan.reason?' (full suite: '+plan.reason+')':''}`)
  if(process.argv.includes('--dry')){
    for(const file of plan.files)console.log(file)
  }else{
    // Only this timed audit needs the CPU before any other tests start.
    if(plan.bench){
      const result=spawnSync(process.execPath,['--test','qa/gapAudit.bench.ts'],{stdio:'inherit'})
      if(result.error)throw result.error
      if(result.status!==0)process.exit(result.status??1)
    }
    if(plan.files.length)await execute(plan.files)
  }
}
