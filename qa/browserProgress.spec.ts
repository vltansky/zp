import {test} from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {browserPlan,mentionsSource,runtimeFiles} from './browserSelection.mjs'
import {checkpointPath,inputKeys,readProgress,remainingWork,reusable} from './browserProgress.mjs'

test('registry coverage preserves explicit reads, transitive imports and smoke, not incidental words',()=>{
  const file='src/places/entrances/index.ts'
  const sources=new Map([['storkSheet','mesh.geometry.index.count'],['unrelated','jump(place)'],
    ['archPassage',''],['reader',"read('src/places/entrances/index.ts')"],['dependent',''],['gate','']])
  const scripts=new Map([...sources.keys()].map(name=>[name,{smoke:name==='gate'}]))
  const inputs=Object.fromEntries([...sources.keys()].map(name=>['qa/'+name+'.mjs',{imports:[]}]))
  Object.assign(inputs,{
    'qa/dependent.mjs':{imports:[{path:'qa/shared.ts'}]},
    'qa/shared.ts':{imports:[{path:'qa/dependent.mjs'},{path:file}]}
  })
  const selected=browserPlan(scripts,[file],inputs,sources)
  assert.deepEqual([...selected.keys()].sort(),['archPassage','dependent','gate','reader'])
  assert.equal(selected.get('dependent'),'imports '+file)
  assert.equal(mentionsSource('src/places/place.ts','unrelated','jump(place)'),false)
  assert.equal(mentionsSource('src/games/index.ts','games',''),true)
  assert.equal(browserPlan(scripts,[file],undefined,sources).size,sources.size)
  assert.equal(browserPlan(scripts,['docs/checks.md'],inputs,sources).size,0)
})

test('runtime dependencies and delivery mode only affect their consumers',()=>{
  assert.deepEqual([...runtimeFiles("readFile('qa/roadViews.json');import {x} from './src/menu.ts'")],
    ['qa/roadViews.json','src/menu.ts'])
  assert.deepEqual([...runtimeFiles("readFile('qa/'+name+'.json');list('lightViews')")],['qa/lightViews.json'])
  assert.equal(runtimeFiles("// import {World} from './src/geography.ts'",'qa/mount.mjs').size,0)
  assert.equal(runtimeFiles("readGameCss(resolve(root,'src/game.css'))",'qa/mount.mjs').size,0)
  assert.equal(runtimeFiles("const near=['qa/specs.mjs'].includes(args[0])",'qa/schedule.mjs').size,0)
  assert.equal(mentionsSource('src/main.ts','riverOptics','async function main(){}'),false)
  assert.equal(mentionsSource('src/en/world.ts','poplarYard','const world=sim.world'),false)
  assert.equal(mentionsSource('src/newYear/district.ts','roads','sim.district.load(1)'),false)
  assert.equal(mentionsSource('src/styles/chat.css','accountDeletion','getBoundingClientRect()'),false)
  assert.equal(mentionsSource('src/styles/chat.css','chatDelivery',''),true)
  assert.ok(runtimeFiles('','qa/facadeBake.mjs').has('assets/masonry_stone_r.webp'))
  assert.ok(runtimeFiles('','qa/hairCards.mjs').has('assets/bob02.webp'))
  const names=['cityConnection','roads']
  const scripts=new Map(names.map(n=>[n,{}]))
  const graph={'qa/cityConnection.mjs':{imports:[{path:'qa/mount.mjs'}]},'qa/roads.mjs':{imports:[]}}
  const keys=(build:string,http=false)=>inputKeys('.',build,graph,names,scripts,()=>http,{}).keys
  const original=keys('a')
  assert.equal(keys('b').cityConnection,original.cityConnection)
  assert.notEqual(keys('b').roads,original.roads)
  assert.notEqual(keys('a',true).roads,original.roads)
  // Auto-detected mount-only scripts (beyond the old 5-item allowlist) are build-independent too.
  const mountNames=['welcome','cafeTabs']
  const mountScripts=new Map(mountNames.map(n=>[n,{}]))
  const mountGraph=Object.fromEntries(mountNames.map(n=>['qa/'+n+'.mjs',{imports:[{path:'qa/mount.mjs'}]}]))
  assert.equal(inputKeys('.','a',mountGraph,mountNames,mountScripts,()=>false,{}).keys.welcome,
    inputKeys('.','b',mountGraph,mountNames,mountScripts,()=>false,{}).keys.welcome)
})

test('failure, known, fixed, timed, manual and changed inputs never count as reusable passes',()=>{
  const names=['good','failed','known','fixed','timing','manual']
  const scripts=new Map(names.map(name=>[name,{timing:name==='timing',manual:name==='manual'}]))
  const results=['pass','FAIL','known','fixed','pass','pass'].map((status,i)=>({name:names[i],code:0,status}))
  const keys=Object.fromEntries(names.map(n=>[n,'original']))
  const record={keys,results}
  assert.deepEqual(reusable(record,keys,names,scripts),[{...results[0],reused:true}])
  assert.deepEqual(reusable(record,{good:'other'},names,scripts),[])
  assert.deepEqual(reusable({results},keys,names,scripts),[])
  assert.deepEqual(reusable(record,{},names,scripts),[])
  assert.deepEqual(reusable(record,keys,['failed'],scripts),[])
})

test('the CLI checkpoints a drained pool on exit 75 and resumes after dist is rebuilt',t=>{
  const root=mkdtempSync(join(tmpdir(),'zp-browser-progress-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const put=(name:string,text:string)=>writeFileSync(join(root,name),text)
  mkdirSync(join(root,'qa'))
  mkdirSync(join(root,'node_modules'))
  for(const pkg of ['playwright','esbuild'])symlinkSync(resolve('node_modules',pkg),join(root,'node_modules',pkg),'dir')
  execFileSync('git',['-c','core.fsmonitor=false','init','-q'],{cwd:root})
  put('.gitignore','dist/\nnode_modules/\n')
  for(const file of ['run','browserProgress','browserSelection','affectedSpecs','failure'])
    copyFileSync('qa/'+file+'.mjs',join(root,'qa',file+'.mjs'))
  put('qa/schedule.mjs','export const browserLimit=2,domLimit=2,acquire=async()=>()=>{}')
  put('qa/harness.mjs',`
    import {readFileSync} from 'node:fs'
    export const chromeArgs=[],standalone='bundle',freshStandalone=async()=>standalone,staleBuild=async()=>false
    export const hashStandalone=async file=>({sha256:readFileSync(file,'utf8')})
  `)
  put('qa/gapAudit.bench.ts','')
  put('qa/coverageRuntime.ts','')
  put('qa/view.json','[]')
  put('qa/helper.mjs',"export const file=new URL('view.json',import.meta.url)")
  put('bundle','one')
  put('qa/scripts.json',JSON.stringify({scripts:{fast:{turns:true},busy:{turns:true}}}))
  put('qa/fast.mjs',"import './helper.mjs';import {appendFileSync} from 'node:fs';appendFileSync('node_modules/calls','x')")
  put('qa/busy.mjs',"import {existsSync} from 'node:fs';if(!existsSync('node_modules/ready'))process.exit(75)")
  const run=(...args:string[])=>spawnSync(process.execPath,['qa/run.mjs',...args],{cwd:root,encoding:'utf8',timeout:15000})
  const file=checkpointPath(realpathSync(root))
  const first=run('fast','busy','--jobs','2')
  assert.equal(first.status,75,first.stderr)
  const partial=readProgress(file)
  assert.equal(partial.complete,false)
  assert.deepEqual(partial.results.map((r:{name:string})=>r.name),['fast'])
  rmSync(join(root,'dist'),{recursive:true})
  put('node_modules/ready','')
  assert.match(run('--resume','--dry').stdout,/1 reusable, 1 to run/)
  assert.ok(!existsSync(join(root,'dist')))
  const second=run('--resume')
  assert.equal(second.status,0,second.stderr)
  const summary=JSON.parse(readFileSync(join(root,'dist/qa/summary.json'),'utf8'))
  assert.ok(summary.complete&&summary.results[0].reused)
  assert.equal(summary.results.length,2)
  assert.equal(readFileSync(join(root,'node_modules/calls'),'utf8'),'x')
  put('qa/unrelated.spec.ts','// changed')
  assert.match(run('--resume','--dry').stdout,/2 reusable, 0 to run/)
  put('qa/view.json','[1]')
  const preview=run('--resume','--dry')
  assert.match(preview.stdout,/1 reusable, 1 to run/)
  assert.match(preview.stdout,/busy +reused pass/)
  assert.equal(run('--resume').status,0)
  assert.equal(readFileSync(join(root,'node_modules/calls'),'utf8'),'xx')
  put('qa/helper.mjs','// changed')
  assert.match(run('--resume','--dry').stdout,/1 reusable, 1 to run/)
  put('qa/helper.mjs',"export const file=new URL('view.json',import.meta.url)")
  put('qa/scripts.json',JSON.stringify({scripts:{fast:{turns:true},busy:{turns:true,args:['new']}}}))
  assert.match(run('--resume','--dry').stdout,/fast +reused pass\s+busy +previous plan/)
  put('bundle','two')
  assert.match(run('--resume','--dry').stdout,/0 reusable, 2 to run/)
  put('bundle','one')
  put('qa/fast.mjs','process.exit(1)')
  assert.equal(run('--resume').status,1)
  assert.equal(run('--failed').status,1)
  // Shared pass cache reuses exact-fingerprint passes even without a local checkpoint,
  // and --fresh bypasses it.
  put('qa/fast.mjs',"import './helper.mjs';import {appendFileSync} from 'node:fs';appendFileSync('node_modules/calls','x')")
  assert.equal(run('fast').status,0)
  rmSync(file,{force:true})
  assert.match(run('--resume','fast','--dry').stdout,/1 reusable, 0 to run/)
  assert.doesNotMatch(run('--resume','fast','--fresh','--dry').stdout,/1 reusable/)
})

test('city-wide sweeps skip unrelated transitive imports unless owned, directly changed, or --sweeps is set',()=>{
  const sources=new Map([['balconies',''],['roam',''],['gate','']])
  const scripts=new Map([
    ['balconies',{sweep:true,owners:['src/balcony.ts','src/housing']}],
    ['roam',{sweep:true,owners:['qa/roam','src/motion.ts']}],
    ['gate',{smoke:true}],
  ])
  const inputs={
    'qa/balconies.mjs':{imports:[{path:'qa/headlessDom.mjs'}]},
    'qa/roam.mjs':{imports:[{path:'qa/headlessDom.mjs'},{path:'qa/roamPilot.ts'}]},
    'qa/headlessDom.mjs':{imports:[{path:'src/chat.ts'}]},
    'qa/roamPilot.ts':{imports:[]},
    'qa/gate.mjs':{imports:[]},
  }

  // Unrelated transitive src/ edit: sweeps are skipped and recorded.
  const skipped=new Map()
  const plan=browserPlan(scripts,['src/chat.ts'],inputs,sources,{skipped})
  assert.deepEqual([...plan.keys()],['gate'])
  assert.deepEqual([...skipped.keys()].sort(),['balconies','roam'])

  // Array form of skipped collector works too.
  const skippedList:string[]=[]
  browserPlan(scripts,['src/chat.ts'],inputs,sources,{skipped:skippedList})
  assert.deepEqual(skippedList.sort(),['balconies','roam'])

  // includeSweeps restores sweeps on transitive imports without marking them skipped.
  const skippedAll=new Map()
  const withSweeps=browserPlan(scripts,['src/chat.ts'],inputs,sources,{includeSweeps:true,skipped:skippedAll})
  assert.deepEqual([...withSweeps.keys()].sort(),['balconies','gate','roam'])
  assert.equal(skippedAll.size,0)

  // Owner prefix match includes only the matching sweep.
  const skippedOwner=new Map()
  const ownerPlan=browserPlan(scripts,['src/housingReadings.ts'],inputs,sources,{skipped:skippedOwner})
  assert.equal(ownerPlan.get('balconies'),'owns src/housingReadings.ts')
  assert.equal(ownerPlan.has('roam'),false)
  assert.equal(skippedOwner.size,0)

  // Shared QA infra changes skip sweeps unless --sweeps is passed, while dedicated qa/ helpers trigger them.
  const skippedInfra=new Map()
  const infraPlan=browserPlan(scripts,['qa/headlessDom.mjs'],inputs,sources,{skipped:skippedInfra})
  assert.equal(infraPlan.has('roam'),false)
  assert.deepEqual([...skippedInfra.keys()].sort(),['balconies','roam'])
  const helperPlan=browserPlan(scripts,['qa/roamPilot.ts'],inputs,sources)
  assert.equal(helperPlan.get('roam'),'imports qa/roamPilot.ts')
  assert.equal(helperPlan.has('balconies'),false)

  // Direct src/ or data/ stem match includes the matching sweep.
  const stemPlan=browserPlan(scripts,['data/balconies.json'],inputs,sources)
  assert.equal(stemPlan.get('balconies'),'checks data/balconies.json')

  // Docs-only edits neither select nor report skipped sweeps.
  const skippedDocs=new Map()
  assert.equal(browserPlan(scripts,['docs/checks.md'],inputs,sources,{skipped:skippedDocs}).size,0)
  assert.equal(skippedDocs.size,0)
})

test('estimates account for parallel work, serial measurements and missing history',()=>{
  const durations={a:30,b:10,c:15,timed:8}
  const names=Object.keys(durations)
  const scripts=new Map(names.map(n=>[n,{timing:n==='timed'}]))
  assert.deepEqual(remainingWork(names,durations,scripts,2),{seconds:38,unknown:0})
  assert.deepEqual(remainingWork([...names,'new'],durations,scripts,1),{seconds:63,unknown:1})
})
