import assert from 'node:assert/strict'
import {test} from 'node:test'
import {scanImports} from './affectedSpecs.mjs'
import {needsReverify} from './land.mjs'

const synthetic={
  'src/main.ts':{imports:[{path:'src/places/index.ts'},{path:'src/photo.ts'}]},
  'src/places/index.ts':{imports:[{path:'src/places/foo.ts'}]},
  'src/places/foo.ts':{imports:[{path:'src/shared.ts'}]},
  'src/photo.ts':{imports:[{path:'src/i18n.ts'}]},
  'src/i18n.ts':{imports:[{path:'src/enStart.ts'}]},
  'src/shared.ts':{imports:[]},
  'src/enStart.ts':{imports:[]},
}

test('exact overlap, transitive imports, and global files trigger re-verify',()=>{
  assert.equal(needsReverify(['src/photo.ts'],[],synthetic),false)
  assert.equal(needsReverify(['src/photo.ts'],['src/photo.ts'],synthetic),true)
  assert.equal(needsReverify(['src/photo.ts'],['src/enStart.ts'],synthetic),true)
  assert.equal(needsReverify(['src/photo.ts'],['src/main.ts'],synthetic),true)
  for(const global of ['data/city.json','package.json','pnpm-lock.yaml','vite.config.mjs','build.mjs','tsconfig.json']){
    assert.equal(needsReverify(['src/photo.ts'],[global],synthetic),true,global)
  }
})

test('unrelated src/ modules skip re-verify even under a shared entry point',()=>{
  assert.equal(needsReverify(['src/photo.ts'],['src/places/foo.ts'],synthetic),false)
  assert.equal(needsReverify(['src/places/foo.ts'],['src/i18n.ts'],synthetic),false)
  assert.equal(needsReverify(['src/photo.ts'],['docs/perf.md'],synthetic),false)
})

test('missing import graph falls back conservatively',()=>{
  assert.equal(needsReverify(['src/photo.ts'],['src/places/foo.ts'],null),true)
  assert.equal(needsReverify(['docs/perf.md'],['src/places/foo.ts'],null),false)
})

test('real Go import graph separates unrelated places from UI modules and tracks src/en/*',async()=>{
  const graph=await scanImports()
  assert.equal(needsReverify(['src/photo.ts'],['src/places/billa.ts'],graph),false)
  assert.equal(needsReverify(['src/photo.ts'],['src/i18n.ts'],graph),true)
  assert.equal(needsReverify(['src/en/account.ts'],['src/launch.ts'],graph),true)
  assert.equal(needsReverify(['src/en/account.ts'],['src/places/billa.ts'],graph),false)
})
