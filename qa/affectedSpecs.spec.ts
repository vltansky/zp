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
