import {globSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,relative} from 'node:path'
import {run} from 'node:test'
import {spec} from 'node:test/reporters'
import {pipeline} from 'node:stream/promises'
import {spawnSync} from 'node:child_process'
import {changedFiles,importGraph,nearest,selectSpecs} from './affectedSpecs.mjs'
import {bench,cacheable,recordPasses,stillPassing,treeId} from './passes.mjs'
import {quietReport} from './quietReport.mjs'

export async function suite(name){
  // The parent passes the selected members only. Direct suite runs still
  // discover all fixture users, in the same deterministic registration order.
  const groups=process.env.ZP_TEST_GROUPS?new Map(JSON.parse(process.env.ZP_TEST_GROUPS)):partition(all()).groups
  for(const file of groups.get(name))await import('../'+file)
}

const nearby=12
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

async function execute(selected,verbose,first,finished){
  const {groups,isolated}=partition(selected)
  // The CLI sorts globs alphabetically, leaving traffic and transit running
  // after other workers finish. The programmatic runner honors this file order.
  const long=new Set(['qa/traffic.spec.ts','qa/transit.spec.ts','qa/curbTrade.spec.ts','qa/coverageRuntime.spec.ts'])
  const suites=[...groups].filter(([,members])=>members.length).map(([name])=>'qa/'+name+'.suite.mjs')
  process.env.ZP_TEST_GROUPS=JSON.stringify([...groups])
  const early=first.filter(f=>isolated.includes(f)),rest=isolated.filter(f=>!early.includes(f))
  const files=[...early,...rest.filter(f=>long.has(f)),...suites,...rest.filter(f=>!long.has(f))]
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
    const report=quietReport(tests,verbose?()=>{}:console.log,file=>finished(relative('.',file)))
    if(verbose)await pipeline(tests,new spec(),process.stdout,{end:false})
    else{for await(const event of tests)void event}
    report.close()
    const local=set=>new Set([...set].filter(Boolean).map(file=>relative('.',file)))
    const ran=local(report.ran),failed=local(report.failed)
    // Failure outside a known spec means a shared process broke: trust none of its members.
    const broken=[...failed].some(file=>!selected.includes(file))
    const shared=new Set([...groups.values()].flat())
    const bad=selected.filter(file=>failed.has(file)||broken&&shared.has(file))
    return {passed:selected.filter(file=>ran.has(file)&&!bad.includes(file)),failed:bad}
  }finally{rmSync(dir,{recursive:true,force:true})}
}

if(import.meta.main){
  const flags=new Set(process.argv.slice(2).filter(arg=>/^--(?:dry|fresh|near|verbose)$/.test(arg)))
  const args=process.argv.slice(2).filter(arg=>!flags.has(arg))
  const [option,base='origin/main']=args
  if(args.length&&(option!=='--affected'||args.length>2||base.startsWith('-')))throw Error('Usage: pnpm test [--affected [base]] [--fresh] [--near] [--verbose] [--dry]')
  const specs=all(),graph=importGraph(),tree=treeId(),changed=option?changedFiles(base):[]
  const plan=option?await selectSpecs(specs,changed,graph):{files:specs,bench:true}
  // The full suite always runs. An affected run leaves out what already passed on the same inputs.
  const wanted=[...plan.files,...(plan.bench?[bench]:[])]
  const {good,since}=option&&!flags.has('--fresh')?await stillPassing(wanted.filter(f=>cacheable(f)),specs,tree,graph):{good:new Set()}
  const todo=plan.files.filter(f=>!good.has(f))
  const close=option&&todo.length?(await nearest(specs,since??changed,graph)).filter(f=>todo.includes(f)):[]
  // A quick look while editing. The rest still has to pass before a push.
  const near=flags.has('--near')&&todo.length>nearby
  const files=near?[...new Set([...close,...todo])].slice(0,nearby):todo,timed=plan.bench&&!good.has(bench)&&!near
  console.log(`Selected ${plan.files.length}/${specs.length} specs${plan.bench?' + gapAudit':''}${plan.reason?' (full suite: '+plan.reason+')':''}`
    +(good.size?`, ${good.size} already passed with these inputs, running ${files.length}${timed?' + gapAudit':''}`:'')
    +(near?`. Only the ${files.length} closest run now, ${todo.length-files.length} are left for a run without --near`:''))
  if(flags.has('--dry')){
    for(const file of files)console.log(file)
  }else{
    const verbose=flags.has('--verbose')||!!process.env.CI,passed=[...good]
    // Save as files finish: a run stopped halfway keeps what it has proved.
    let saved=Date.now()
    const remember=failed=>{
      saved=Date.now()
      if(treeId()!==tree)return false
      recordPasses(tree,passed.filter(f=>cacheable(f)),{failed})
      return true
    }
    // Only this timed audit needs the CPU before any other tests start.
    if(timed){
      const result=spawnSync(process.execPath,['--test',bench],verbose?{stdio:'inherit'}:{encoding:'utf8'})
      if(result.error)throw result.error
      if(result.status!==0){if(!verbose)console.log(result.stdout+result.stderr);process.exit(result.status??1)}
      passed.push(bench)
    }
    let failed=[]
    if(files.length){
      const result=await execute(files,verbose,close.slice(0,nearby),file=>{
        if(!files.includes(file))return
        passed.push(file)
        if(Date.now()-saved>5000)remember()
      })
      passed.push(...result.passed)
      failed=result.failed
    }
    // Editing during the run leaves it unclear which version each spec read.
    if(!remember(failed))console.log('Files changed during the run, so these passes are not remembered.')
  }
}
