import {test} from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync,existsSync,globSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,symlinkSync,utimesSync,writeFileSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {browserPlan,mentionsSource,runtimeFiles} from './browserSelection.mjs'
import {checkpointPath,inputKeys,readProgress,recordBrowserPass,recordTreePass,remainingWork,reusable,stillPassingBrowser} from './browserProgress.mjs'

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
  for(const file of ['run','browserProgress','browserSelection','affectedSpecs','failure','passes'])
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

test('tree-diff pass cache reuses unaffected full-game scenarios across rebases and enforces safety gates',t=>{
  const sharedDir=mkdtempSync(join(tmpdir(),'zp-tree-pass-'))
  t.after(()=>rmSync(sharedDir,{recursive:true,force:true}))
  const scripts=new Map([
    ['traffic',{}],
    ['chatDelivery',{}],
    ['balconies',{sweep:true,owners:['src/balcony.ts']}],
    ['gate',{smoke:true}],
    ['fps',{timing:true}],
    ['inspect',{manual:'by eye'}],
  ])
  const sources=new Map([
    ['traffic',''],
    ['chatDelivery',"import '../src/chatFilter.ts'"],
    ['balconies',''],
    ['gate',''],
    ['fps',''],
    ['inspect',''],
  ])
  const inputs={
    'qa/traffic.mjs':{imports:[]},
    'qa/chatDelivery.mjs':{imports:[{path:'src/chatFilter.ts'}]},
    'qa/balconies.mjs':{imports:[{path:'qa/headlessDom.mjs'}]},
    'qa/headlessDom.mjs':{imports:[{path:'src/chatFilter.ts'}]},
    'qa/gate.mjs':{imports:[]},
    'qa/fps.mjs':{imports:[]},
    'qa/inspect.mjs':{imports:[]},
  }
  const names=[...scripts.keys()]
  const envKey='env-v1'

  for(const name of names)recordTreePass(sharedDir,envKey,'tree-old',name,12)
  // Merging onto the same tree preserves earlier passes and updates the latest one.
  recordTreePass(sharedDir,envKey,'tree-old','traffic',9)
  const stored=JSON.parse(readFileSync(join(sharedDir,'tree-tree-old.json'),'utf8'))
  assert.equal(stored.version,2)
  assert.equal(stored.key,envKey)
  assert.equal(stored.passed.traffic,9)
  assert.equal(stored.passed.chatDelivery,12)

  // Unrelated edit reuses traffic, skips affected chatDelivery and transitively affected sweep balconies,
  // and never reuses smoke, timing, or manual scripts.
  const reused=stillPassingBrowser({
    names,scripts,tree:'tree-new',envKey,inputs,sources,sharedDir,
    diff:()=>['src/chatFilter.ts'],
  })
  assert.deepEqual(reused,[{name:'traffic',code:0,seconds:9,status:'pass',reused:true}])

  // Packaging/build changes and asset edits invalidate tree-diff reuse for full-game scripts.
  assert.deepEqual(stillPassingBrowser({
    names,scripts,tree:'tree-new',envKey,inputs,sources,sharedDir,
    diff:()=>['build.mjs'],
  }),[])
  assert.deepEqual(stillPassingBrowser({
    names,scripts,tree:'tree-new',envKey,inputs,sources,sharedDir,
    diff:()=>['assets/brick_wall_diffuse.webp'],
  }),[])

  // Mismatched envKey never reuses records.
  assert.deepEqual(stillPassingBrowser({
    names,scripts,tree:'tree-new',envKey:'env-v2',inputs,sources,sharedDir,
    diff:()=>[],
  }),[])

  // Pruned/corrupt git tree error in diff is skipped and falls through to older valid tree records.
  recordTreePass(sharedDir,envKey,'tree-pruned','traffic',3)
  const oldTime=new Date(Date.now()-10_000)
  const newTime=new Date(Date.now())
  utimesSync(join(sharedDir,'tree-tree-old.json'),oldTime,oldTime)
  utimesSync(join(sharedDir,'tree-tree-pruned.json'),newTime,newTime)
  const fallback=stillPassingBrowser({
    names:['traffic','chatDelivery'],scripts,tree:'tree-new',envKey,inputs,sources,sharedDir,
    diff:(from:string)=>{
      if(from==='tree-pruned')throw new Error('fatal: bad object tree-pruned')
      return ['src/chatFilter.ts']
    },
  })
  assert.deepEqual(fallback,[{name:'traffic',code:0,seconds:9,status:'pass',reused:true}])

  // Retention keeps tree-*.json separate from exact-key *.json files and caps tree-*.json at 100.
  recordBrowserPass(sharedDir,'traffic','exact-key-1',5)
  for(let i=0;i<105;i++)recordTreePass(sharedDir,envKey,`tree-cap-${i}`,'traffic',1)
  assert.ok(existsSync(join(sharedDir,'exact-key-1.json')))
  assert.equal(globSync(join(sharedDir,'tree-*.json')).length,100)
  assert.equal(stillPassingBrowser({
    names:['traffic'],scripts,tree:'tree-new',envKey,inputs,sources,sharedDir,
    diff:()=>['src/chatFilter.ts'],
  }).length,1)
})

test('CLI reuses unaffected full-game pass via tree diff after bundle rebuild and --fresh bypasses it',t=>{
  const root=mkdtempSync(join(tmpdir(),'zp-browser-tree-cli-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const put=(name:string,text:string)=>writeFileSync(join(root,name),text)
  mkdirSync(join(root,'qa'))
  mkdirSync(join(root,'src'))
  mkdirSync(join(root,'dist'))
  mkdirSync(join(root,'node_modules'))
  for(const pkg of ['playwright','esbuild'])symlinkSync(resolve('node_modules',pkg),join(root,'node_modules',pkg),'dir')
  execFileSync('git',['-c','core.fsmonitor=false','init','-q'],{cwd:root})
  put('.gitignore','dist/\nnode_modules/\n')
  for(const file of ['run','browserProgress','browserSelection','affectedSpecs','failure','passes'])
    copyFileSync('qa/'+file+'.mjs',join(root,'qa',file+'.mjs'))
  put('qa/schedule.mjs','export const browserLimit=2,domLimit=2,acquire=async()=>()=>{}')
  put('qa/harness.mjs',`
    import {readFileSync} from 'node:fs'
    export const chromeArgs=[],standalone='dist/Zaporizhzhia.html',freshStandalone=async()=>standalone,staleBuild=async()=>false
    export const hashStandalone=async file=>({sha256:readFileSync(file,'utf8')})
  `)
  put('qa/gapAudit.bench.ts','')
  put('qa/coverageRuntime.ts','')
  put('src/chatFilter.ts','export const filter=1\n')
  put('dist/Zaporizhzhia.html','bundle-v1')
  put('qa/scripts.json',JSON.stringify({scripts:{
    traffic:{turns:true},
    chatDelivery:{turns:true},
    gate:{smoke:true,turns:true},
  }}))
  put('qa/traffic.mjs','export {}')
  put('qa/chatDelivery.mjs',"import '../src/chatFilter.ts'")
  put('qa/gate.mjs','export {}')
  execFileSync('git',['add','-A'],{cwd:root})
  execFileSync('git',['-c','user.email=test@example.com','-c','user.name=Test','commit','-q','-m','init'],{cwd:root})
  const run=(...args:string[])=>spawnSync(process.execPath,['qa/run.mjs',...args],{cwd:root,encoding:'utf8',timeout:15000})
  const first=run('traffic','chatDelivery','gate')
  assert.equal(first.status,0,first.stderr)

  // Unrelated src edit + rebuilt bundle invalidates exact-key cache; tree diff reuses only traffic.
  put('src/chatFilter.ts','export const filter=2\n')
  // A same-size rewrite can share the indexed timestamp on filesystems with
  // second precision. Make the edit observable without a wall-clock sleep.
  utimesSync(join(root,'src/chatFilter.ts'),946684800,946684800)
  put('dist/Zaporizhzhia.html','bundle-v2')
  const preview=run('--resume','traffic','chatDelivery','gate','--dry')
  assert.equal(preview.status,0,preview.stderr)
  assert.match(preview.stdout,/1 reusable, 2 to run/)
  assert.match(preview.stdout,/traffic +reused pass/)
  assert.doesNotMatch(preview.stdout,/chatDelivery +reused pass/)
  assert.doesNotMatch(preview.stdout,/gate +reused pass/)

  // --fresh bypasses both exact-key and tree-diff caches.
  const freshPreview=run('--resume','traffic','chatDelivery','gate','--fresh','--dry')
  assert.equal(freshPreview.status,0,freshPreview.stderr)
  assert.match(freshPreview.stdout,/0 reusable, 3 to run/)
})
