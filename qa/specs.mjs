import {globSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'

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
  const suites=[...groups.keys()].map(name=>'qa/'+name+'.suite.mjs')
  // Node invalidates compiled modules when source or runtime changes. Workers still get fresh state.
  process.env.NODE_COMPILE_CACHE??='node_modules/.cache/node-tests'
  const result=spawnSync(process.execPath,['--test','--test-concurrency=4',...suites,...isolated],{stdio:'inherit'})
  if(result.error)throw result.error
  process.exitCode=result.status??1
}
