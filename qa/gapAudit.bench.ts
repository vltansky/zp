import './timing.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'

// Run before the parallel suite so competing city loads do not consume the five-second budget.
test('node qa/gapAudit.mjs --json stays wired', () => {
  const out=JSON.parse(execFileSync(process.execPath,['qa/gapAudit.mjs','--json','--top','3'],{cwd:new URL('..',import.meta.url),encoding:'utf8'}))
  assert.equal(out.flattened.length,3)
  assert.equal(out.unmodeled.length,3)
  assert.ok(out.features.length>=out.places)
  assert.ok(out.ms<5000,'offline audit runs under 5 s: '+out.ms)
})
