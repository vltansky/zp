import assert from 'node:assert/strict'
import {test} from 'node:test'
import {selectSpecs} from './affectedSpecs.mjs'

const specs=['qa/agentDocs.spec.ts','qa/changelog.spec.ts','qa/atlasPois.spec.ts','qa/localization.spec.ts','qa/riverBridges.spec.ts']
const graph=async()=>({
  'qa/riverBridges.spec.ts':{imports:[{path:'shared'}]},
  shared:{imports:[{path:'src/spillwaySkyline.ts'},{path:'shared'}]},
  'qa/localization.spec.ts':{imports:[]},
  'qa/agentDocs.spec.ts':{imports:[]},
})

test('affected specs combine edits, transitive imports, literal reads and directory scans',async()=>{
  const plan=await selectSpecs(specs,['qa/atlasPois.spec.ts','src/spillwaySkyline.ts','src/control.ts'],graph)
  assert.equal(plan.bench,true)
  assert.deepEqual(plan.files,specs.filter(f=>f!=='qa/changelog.spec.ts'))
})

test('docs and individual specs need neither a city audit nor the dependency graph',async()=>{
  const plan=await selectSpecs(specs,['README.md','qa/atlasPois.spec.ts'])
  assert.deepEqual(plan,{files:['qa/agentDocs.spec.ts','qa/atlasPois.spec.ts'],bench:false})
  assert.deepEqual(await selectSpecs(specs,[]),{files:[],bench:false})
})

test('a single uncertain input forces the full suite even alongside a known edit',async()=>{
  for(const path of ['data/city.json','package.json','qa/specs.mjs','src/deleted.ts','src/traffic.ts']){
    const plan=await selectSpecs(specs,['qa/atlasPois.spec.ts',path],graph)
    assert.deepEqual(plan.files,specs)
    assert.ok(plan.reason&&plan.bench)
  }
  const plan=await selectSpecs(specs,['src/control.ts'],async()=>{throw Error('broken import')})
  assert.deepEqual(plan.files,specs)
  assert.match(plan.reason,/broken import/)
})

test('qa helpers reach the specs that import, run or read them',async()=>{
  const all=['qa/exteriorViews.spec.ts','qa/gapCensus.spec.ts','qa/guard.spec.ts']
  const pick=async(path:string)=>(await selectSpecs(all,[path],async()=>({
    'qa/guardRules.mjs':{imports:[]},
    'qa/guard.spec.ts':{imports:[{path:'qa/guardRules.mjs'}]},
    'qa/gapAudit.bench.ts':{imports:[{path:'qa/gapAudit.mjs'}]},
  })))
  assert.deepEqual(await pick('qa/guardRules.mjs'),{files:['qa/guard.spec.ts'],bench:false})
  assert.ok((await pick('qa/publicInteriors.mjs')).files.includes('qa/exteriorViews.spec.ts'),'run as a child process')
  const decisions=await pick('qa/gapDecisions/khortytskyi.json')
  assert.ok(decisions.files.includes('qa/gapCensus.spec.ts')&&!decisions.reason)
  assert.equal((await pick('qa/gapAudit.mjs')).bench,true)
})

test('the test runner and unknown qa files still force the full suite',async()=>{
  for(const path of ['qa/specs.mjs','qa/affectedSpecs.mjs','qa/survey.suite.mjs','qa/deleted.mjs','qa/facade_map.py']){
    const plan=await selectSpecs(specs,['qa/atlasPois.spec.ts',path],graph)
    assert.deepEqual(plan.files,specs,path)
    assert.ok(plan.reason&&plan.bench,path)
  }
})

test('relay docs, relay JS, CSS modules and assets scanners avoid full-suite fallbacks',async()=>{
  const all=['qa/agentDocs.spec.ts','qa/assetsMobile.spec.ts','qa/changelogPolicy.spec.ts','qa/cityRules.spec.ts','qa/multiplayer.spec.ts','qa/scripts.spec.ts']
  const withGap=async()=>({
    'qa/assetsMobile.spec.ts':{imports:[]},
    'qa/multiplayer.spec.ts':{imports:[{path:'src/multiplayer.ts'}]},
    'qa/gapAudit.mjs':{imports:[{path:'src/geography.ts'}]},
  })
  const readme=await selectSpecs(all,['relay/README.md'],withGap)
  assert.equal(readme.reason,undefined)
  assert.equal(readme.bench,false)
  assert.deepEqual(readme.files,['qa/agentDocs.spec.ts','qa/changelogPolicy.spec.ts'])

  const relay=await selectSpecs(all,['relay/city.js'],withGap)
  assert.equal(relay.reason,undefined)
  assert.equal(relay.bench,false)
  assert.ok(relay.files.includes('qa/cityRules.spec.ts')&&!relay.files.includes('qa/assetsMobile.spec.ts'))

  const css=await selectSpecs(all,['src/styles/chat.css'],withGap)
  assert.equal(css.reason,undefined)
  assert.equal(css.bench,false)
  assert.ok(css.files.includes('qa/changelogPolicy.spec.ts')&&!css.files.includes('qa/assetsMobile.spec.ts'))

  const mp=await selectSpecs(all,['src/multiplayer.ts'],withGap)
  assert.equal(mp.reason,undefined)
  assert.equal(mp.bench,false)
  assert.ok(mp.files.includes('qa/multiplayer.spec.ts')&&!mp.files.includes('qa/assetsMobile.spec.ts'))

  const geo=await selectSpecs([...all,'qa/riverBridges.spec.ts'],['src/geography.ts'],async()=>({
    ...(await withGap()),
    'qa/riverBridges.spec.ts':{imports:[{path:'src/geography.ts'}]},
  }))
  assert.equal(geo.bench,true)
})
