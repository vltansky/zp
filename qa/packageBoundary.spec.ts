import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const workflow=readFileSync('.github/workflows/zp-package.yml','utf8')
const steps=workflow.split(/^      - /m).slice(1)

test('release credentials and side effects are unavailable on rehearsal pushes',()=>{
  assert.match(workflow,/branches: \[vladta\/zp-deploy-rehearsal\]/)
  assert.match(workflow,/github.ref == 'refs\/heads\/vladta\/zp-production'/)
  assert.match(workflow,/github.actor == 'github-actions\[bot\]'/)
  assert.match(workflow,/vars.ZP_PUBLIC_RELEASE == 'enabled'/)
  assert.match(workflow,/workflow_dispatch' && 'zp-production' \|\| 'zp-package-dry-run'/)
  for(const action of ['secrets.ZP_ACCOUNT_STORE_TOKEN','secrets.ZP_WIX_RELEASE_KEY','" release --comment']){
    const matching=steps.filter(s=>s.includes(action))
    assert.equal(matching.length,1,action)
    assert.match(matching[0],/if: github.event_name == 'workflow_dispatch'/)
  }
})

test('private checkout follows the public cache and no package is uploaded',()=>{
  const save=steps.findIndex(s=>s.includes('actions/cache/save@'))
  assert.ok(save>0&&save<steps.findIndex(s=>s.includes('secrets.SITE_SNAPSHOT_KEY')))
  assert.doesNotMatch(workflow,/upload-artifact|pull_request_target/)
  assert.doesNotMatch(workflow,/ZP_TELEGRAM|zp-telegram.mjs (send|snapshot)/)
  assert.ok(workflow.includes('node scripts/verifyMisto.mjs'))
  assert.match(readFileSync('scripts/offlinePackage.sh','utf8'),/release-assets.json/)
  assert.match(readFileSync('scripts/packageRehearsal.sh','utf8'),/--network none/)
})
