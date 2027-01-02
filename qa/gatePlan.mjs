// Classifies changed files since a base ref into verification tiers (T0 / T1 / T2)
// and prints the minimum required verification commands.
//   pnpm gate:plan [base] [--json]
import {availableParallelism,loadavg} from 'node:os'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {changedFiles} from './affectedSpecs.mjs'
import {queueSnapshot} from './schedule.mjs'

const DOCS_ONLY=/^(?:docs\/|skills\/|adr\/|\.vs\/verify-map\/)|\.md$/
const T0_OTHER=/^(?:changes\/|src\/en\/|src\/styles\/|src\/game\.css$|qa\/[^/]+\.spec\.ts$|qa\/[^/]+Views\.json$)/
const SINGLE_PLACE=/^src\/places\/([^/]+)\.ts$/
const EXCLUDED_PLACES=new Set(['index','place'])

const T2_SRC=new RegExp([
  '(?:^|\\/)(?:city|street)?[Rr]ender(?:er|ing)\\.ts$',
  '[Ss]hader',
  '(?:^|\\/)light(?:ing|Uniforms|ingProfile)?\\.ts$',
  '(?:bounce|cabin|room|spillway|tower|window)Light\\.ts$',
  '(?:farLamplight|lampStreaks)\\.ts$',
  '(?:^|\\/)sky(?:Lighting|Transfer|line)|Skyline\\.ts$',
  '(?:atmosphereLut|horizonGrid|riverHorizon)\\.ts$',
  '(?:^|\\/)water|[a-z]+Water\\.ts$|water(?:way|Mirror|Filaments)\\.ts$',
  '(?:^|\\/)foliage\\.ts$',
  '(?:^|\\/)crown(?:Detail|Geometry|Placement)\\.ts$|(?:fine|verge|winter)Crown\\.ts$',
  '[Tt]exture',
  '(?:^|\\/)stream(?:Cache|Policy|Survey)?\\.ts$|landmarkStream\\.ts$',
  '(?:^|\\/)district|\\/district\\.ts$',
  '(?:^|\\/)lod(?:\\.|[A-Z_-]|$)|Lod(?:\\.|[A-Z]|$)',
  '(?:^|\\/)crowd|Crowd\\.ts$',
  '(?:^|\\/)vehicle|Vehicle\\.ts$',
  '(?:^|\\/)traffic|Traffic\\.ts$',
  '(?:^|\\/)terrain|Terrain\\.ts$',
  '(?:^|\\/)ground(?:Cache|Coats|Cover|Grid|Queue|Shade|Worker)\\.ts$|surfaceLayers\\.ts$',
  '(?:^|\\/)perf|Perf(?:\\.|[A-Z]|$)',
].join('|'))

const T2_ROOT=/^(?:build|cityPayload|districtBuildings|districtGeometry|districtPayload|indexedPayload|payloadCache|aerialPreview|openingCity|inlineWorker|mobileModels|retainRelease|shaderComments|vite\.config)\.mjs$/
const T2_DATA=/^data\/(?:city\.json|prepare\.py|trees\.json|woodland\.json|riverGrade\.json|green-2016\.bin)$/
const T2_QA=/^qa\/(?:guard|guardRules|perf|perfBreakdown|mobileBootProfile|renderBudget|retinaRecovery|frameRelief|overlookPerf|streaming|streamPlateau|walkPerformance|mobile|mobileMemory|gpuMemory)\.mjs$/

function isSinglePlace(file){
  const match=SINGLE_PLACE.exec(file)
  return Boolean(match&&!EXCLUDED_PLACES.has(match[1]))
}

function isT0File(file){
  return DOCS_ONLY.test(file)||T0_OTHER.test(file)||isSinglePlace(file)
}

function isT2File(file){
  if(DOCS_ONLY.test(file)||T0_OTHER.test(file))return false
  if(file.startsWith('src/'))return !isSinglePlace(file)&&T2_SRC.test(file)
  if(T2_ROOT.test(file))return true
  if(T2_DATA.test(file))return true
  if(T2_QA.test(file))return true
  return false
}

export function classifyRisk(changed){
  const files=[...new Set(changed.map(f=>f.replace(/^\.\//,'')).filter(Boolean))]
  if(!files.length){
    return {
      tier:'T0',
      label:'No changes',
      docsOnly:false,
      triggers:[],
      commands:[],
      notes:['No changed files since base.'],
    }
  }

  const t2Triggers=files.filter(isT2File)
  if(t2Triggers.length){
    return {
      tier:'T2',
      label:'Engine / Render / Perf / Shaders / LOD / Core Streaming / Crowd Draw / Data',
      docsOnly:false,
      triggers:t2Triggers,
      commands:[
        'pnpm check --build',
        'pnpm qa --affected',
        'pnpm guard',
        'pnpm mobile',
        'pnpm perf:retina -- --check',
      ],
      notes:[
        'Prefer `pnpm qa:ci` to offload build/specs/qa/mobile/guard to GitHub Actions (0% local CPU).',
        'Run perf:retina locally only on a quiet host or after landing if engine FPS is at stake.',
      ],
    }
  }

  const places=files.filter(isSinglePlace)
  const nonT0=files.filter(f=>!isT0File(f))
  // Touching more than one place file stops being a single-place local edit.
  const t1Triggers=[...nonT0,...(places.length>1?places:[])]
  if(t1Triggers.length){
    return {
      tier:'T1',
      label:'Feature / Gameplay / UI / Multiplayer / Audio',
      docsOnly:false,
      triggers:t1Triggers,
      commands:[
        'pnpm check --build',
        'pnpm qa --affected',
        'pnpm guard',
      ],
      notes:[
        'Prefer `pnpm qa:ci` to offload build/specs/qa/mobile/guard to GitHub Actions (0% local CPU).',
        'City-wide sweeps are excluded by default unless an owner file changed (pass --sweeps to force).',
        'Guard is deterministic and load-immune; perf:retina is not needed for T1.',
      ],
    }
  }

  const docsOnly=files.every(f=>DOCS_ONLY.test(f))
  if(docsOnly){
    return {
      tier:'T0',
      label:'Local / Docs / Copy / Single Place / Pure UI CSS',
      docsOnly:true,
      triggers:files,
      commands:['node --test qa/agentDocs.spec.ts'],
      notes:['Docs-only change; full build, guard, and perf checks are not needed.'],
    }
  }

  return {
    tier:'T0',
    label:'Local / Docs / Copy / Single Place / Pure UI CSS',
    docsOnly:false,
    triggers:files,
    commands:['pnpm check --near'],
    notes:['Run a targeted scenario if this change is visible in the browser.'],
  }
}

function main(argv){
  if(argv.includes('--help')||argv.includes('-h')){
    console.log('Usage: node qa/gatePlan.mjs [base] [--json]\n  base   git ref to diff against (default: origin/main)\n  --json print machine-readable JSON')
    return
  }
  const asJson=argv.includes('--json')
  const base=argv.find(a=>!a.startsWith('--'))??'origin/main'
  const changed=changedFiles(base)
  const plan=classifyRisk(changed)
  const queue=queueSnapshot()
  const loadRatio=+(loadavg()[0]/Math.max(1,availableParallelism())).toFixed(2)
  const localBusy=queue.hasExclusive||queue.waiting>0||queue.busyBrowser||loadRatio>=0.75
  const route=plan.tier==='T0'
    ?{target:'local',reason:'T0 lightweight check — seconds locally'}
    :localBusy
      ?{target:'ci',reason:`local queue/load busy (running=${queue.running}, waiting=${queue.waiting}, load=${loadRatio}) — use pnpm qa:ci`}
      :{target:'ci',reason:'T1/T2 multi-check workload — use pnpm qa:ci (or pnpm qa:ci --auto for small idle diffs)'}
  if(asJson){
    console.log(JSON.stringify({base,changed,...plan,route,queue,loadRatio},null,2))
    return
  }
  console.log(`Gate plan: ${plan.tier} — ${plan.label} (${changed.length} changed files since ${base})`)
  console.log(`Route: ${route.target} — ${route.reason}`)
  if(plan.triggers.length){
    const preview=plan.triggers.slice(0,8).join(', ')
    const extra=plan.triggers.length>8?` (+${plan.triggers.length-8} more)`:''
    console.log(`Triggers: ${preview}${extra}`)
  }
  if(plan.commands.length){
    console.log('Commands:')
    for(const cmd of plan.commands)console.log(`  ${cmd}`)
  }
  if(plan.notes.length){
    console.log('Notes:')
    for(const note of plan.notes)console.log(`  - ${note}`)
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main(process.argv.slice(2))
}
