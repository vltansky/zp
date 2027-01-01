import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {test} from 'node:test'
import {classifyRisk} from './gatePlan.mjs'

test('empty change list returns T0 with no commands',()=>{
  const plan=classifyRisk([])
  assert.equal(plan.tier,'T0')
  assert.deepEqual(plan.commands,[])
  assert.deepEqual(plan.triggers,[])
})

test('docs-only changes stay T0 even when filenames mention guard, perf, or water',()=>{
  const plan=classifyRisk([
    'docs/guard.md',
    'skills/zp-perf/SKILL.md',
    'adr/0001-place-registry.md',
    'docs/places/waterfront.md',
    'AGENTS.md',
    'relay/README.md',
  ])
  assert.equal(plan.tier,'T0')
  assert.equal(plan.docsOnly,true)
  assert.deepEqual(plan.commands,['node --test qa/agentDocs.spec.ts'])
})

test('local copy, pure UI CSS, single place, changelog, specs and view JSON stay T0',()=>{
  for(const files of [
    ['src/en/chat.ts'],
    ['src/styles/chat.css'],
    ['src/game.css'],
    ['src/places/kaskad.ts'],
    ['src/places/kaskad.ts','docs/places/kaskad.md','qa/kaskad.spec.ts','qa/kaskadViews.json'],
    ['changes/2026-01-01-note.json'],
    ['qa/guard.spec.ts'],
    ['qa/perfInvariants.spec.ts'],
    ['qa/roadViews.json'],
  ]){
    const plan=classifyRisk(files)
    assert.equal(plan.tier,'T0',files.join(', '))
    assert.equal(plan.docsOnly,false,files.join(', '))
    assert.deepEqual(plan.commands,['pnpm check --near'],files.join(', '))
  }
})

test('multiple places or place registry files escalate from T0 to T1',()=>{
  const twoPlaces=classifyRisk(['src/places/kaskad.ts','src/places/sotsmisto.ts'])
  assert.equal(twoPlaces.tier,'T1')
  assert.deepEqual(twoPlaces.triggers,['src/places/kaskad.ts','src/places/sotsmisto.ts'])

  for(const file of ['src/places/index.ts','src/places/place.ts','src/places/entrances/academy226.ts']){
    const plan=classifyRisk([file])
    assert.equal(plan.tier,'T1',file)
    assert.deepEqual(plan.triggers,[file])
  }
})

test('feature, gameplay, UI, multiplayer, audio and non-engine files classify as T1 without perf:retina',()=>{
  for(const file of [
    'src/radio.ts',
    'src/control.ts',
    'src/accountEntry.ts',
    'src/multiplayer.ts',
    'src/main.ts',
    'relay/city.js',
    'qa/run.mjs',
    // Regression checks: substring traps must NOT falsely escalate to T2.
    'src/flight.ts',
    'src/birdFlight.ts',
    'src/fanlight.ts',
    'src/andriivskyiCathedral.ts',
    'src/borodynskyiPanels.ts',
    'src/khortytsia/molodniaga.ts',
  ]){
    const plan=classifyRisk([file])
    assert.equal(plan.tier,'T1',file)
    assert.deepEqual(plan.commands,['pnpm check --build','pnpm qa --affected','pnpm guard'],file)
    assert.ok(!plan.commands.some(c=>c.includes('perf:retina')),file)
  }
})

test('engine, render, perf, shaders, LOD, streaming, crowd, vehicle, traffic, terrain, data and guard classify as T2',()=>{
  for(const file of [
    'src/cityRenderer.ts',
    'src/rendering.ts',
    'src/streetRenderer.ts',
    'src/bondShader.ts',
    'src/light.ts',
    'src/skyLighting.ts',
    'src/riverWater.ts',
    'src/foliage.ts',
    'src/crownGeometry.ts',
    'src/textureCache.ts',
    'src/stream.ts',
    'src/districtGeometry.ts',
    'src/vehicleLod.ts',
    'src/frontageLod.ts',
    'src/crowd.ts',
    'src/crowdFar.ts',
    'src/vehicle.ts',
    'src/traffic.ts',
    'src/groundGrid.ts',
    'src/surfaceLayers.ts',
    'cityPayload.mjs',
    'build.mjs',
    'data/city.json',
    'qa/guard.mjs',
    'qa/guardRules.mjs',
    'qa/perf.mjs',
    'qa/mobileBootProfile.mjs',
  ]){
    const plan=classifyRisk([file])
    assert.equal(plan.tier,'T2',file)
    assert.deepEqual(plan.triggers,[file],file)
    assert.deepEqual(plan.commands,[
      'pnpm check --build',
      'pnpm qa --affected',
      'pnpm guard',
      'pnpm mobile',
      'pnpm perf:retina -- --check',
    ],file)
  }
})

test('highest risk tier wins in mixed diffs and leading ./ is normalized',()=>{
  const t1=classifyRisk(['docs/README.md','src/styles/chat.css','./src/radio.ts'])
  assert.equal(t1.tier,'T1')
  assert.deepEqual(t1.triggers,['src/radio.ts'])

  const t2=classifyRisk(['docs/guard.md','src/radio.ts','./src/stream.ts','src/stream.ts'])
  assert.equal(t2.tier,'T2')
  assert.deepEqual(t2.triggers,['src/stream.ts'])
})

test('CLI outputs valid JSON with base and tier',()=>{
  const raw=execFileSync(process.execPath,['qa/gatePlan.mjs','HEAD','--json'],{encoding:'utf8'})
  const out=JSON.parse(raw)
  assert.equal(out.base,'HEAD')
  assert.ok(['T0','T1','T2'].includes(out.tier))
  assert.ok(Array.isArray(out.changed))
  assert.ok(Array.isArray(out.commands))
})
