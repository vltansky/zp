import {globSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {run} from 'node:test'
import {spec} from 'node:test/reporters'
import {pipeline} from 'node:stream/promises'

// Only explicit fixture consumers share a process. A new spec stays isolated by default.
const groups=new Map([['survey',[]],['packed',[]]])
const isolated=[]
for(const file of globSync('qa/*.spec.ts').sort()){
  const source=readFileSync(file,'utf8')
  const group=/^import \{(survey|packed)World\} from '\.\/\1World\.ts'/m.exec(source)
  if(group)groups.get(group[1]).push(file)
  else isolated.push(file)
}

export async function suite(name){
  // Serial imports preserve registration order and share one module instance per fixture.
  for(const file of groups.get(name))await import('../'+file)
}

if(import.meta.main){
  // The CLI sorts globs alphabetically, leaving traffic and transit running
  // after other workers finish. The programmatic runner honors this file order.
  const long=new Set(['qa/traffic.spec.ts','qa/transit.spec.ts','qa/curbTrade.spec.ts','qa/coverageRuntime.spec.ts'])
  const suites=[...groups.keys()].map(name=>'qa/'+name+'.suite.mjs')
  const files=[...isolated.filter(f=>long.has(f)),...suites,...isolated.filter(f=>!long.has(f))]
  // Node invalidates compiled modules when source or runtime changes. Workers still get fresh state.
  process.env.NODE_COMPILE_CACHE??='node_modules/.cache/node-tests'
  // Pack once per invocation. A private directory keeps simultaneous worktrees
  // independent and the reporter waits for all readers before cleanup.
  const {packedJson}=await import('./packedCity.ts')
  const dir=mkdtempSync(join(tmpdir(),'zp-specs-'))
  try{
    const path=join(dir,'city.json')
    writeFileSync(path,packedJson(),{mode:0o400})
    process.env.ZP_TEST_PACKED_JSON=path
    const tests=run({files,concurrency:4})
    tests.on('test:fail',()=>{process.exitCode=1})
    await pipeline(tests,new spec(),process.stdout,{end:false})
  }finally{rmSync(dir,{recursive:true,force:true})}
}
