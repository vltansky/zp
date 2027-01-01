// Computes a balanced GitHub Actions shard plan from the current branch diff.
//   node qa/ciShard.mjs [base] [--shards N] [--sweeps]
//   node qa/ciShard.mjs --all-sweeps
import {execFileSync} from 'node:child_process'
import {globSync,readFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {changedFiles,importGraph,selectSpecs} from './affectedSpecs.mjs'
import {browserPlan,runtimeFiles} from './browserSelection.mjs'
import {classifyRisk} from './gatePlan.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')

// Approximate median seconds on 4-core Linux SwiftShader for LPT bin-packing.
// Only affects shard balancing, never which checks run.
export const scriptWeights=new Map([
  ['retailSurvey',1500],['roam',1350],['radioRender',500],['peerCrowd',360],
  ['games',340],['realism',320],['polyakBoarding',300],['subwayCrowd',260],
  ['islandCourt',230],['publicDrive',230],['bond',200],['plinthSurvey',200],
  ['gate',190],['porchSurvey',150],['housing',115],['lobby',110],
  ['plates',110],['shopCoverage',100],['arrivalSetup',100],['shopMovement',90],
  ['polyakRoute',90],['balconies',85],['layerAudit',70],['people',70],
  ['peerArrival',65],['mobileMenu',65],['mobile',60],['launchGate',55],
  ['radio',50],['shopWalkAudit',50],['arrival',45],['traffic',45],
  ['heldCity',45],['yardTrees',45],['roadsideTrees',45],['terraceSurvey',45],
  ['canopyAudit',40],['benches',40],['lampSleeves',40],['archPassage',30],
])

export function packShards(names,maxShards=10,weights=scriptWeights,targetSeconds=360){
  const list=[...names]
  if(!list.length)return []
  const weightOf=name=>weights.get(name)??18
  const sorted=list.sort((a,b)=>weightOf(b)-weightOf(a)||a.localeCompare(b))
  const total=sorted.reduce((sum,name)=>sum+weightOf(name),0)
  // Never spawn more shards than needed to stay near targetSeconds (or the heaviest
  // single script, which already sets the lower bound on wall-clock duration).
  const effectiveTarget=Math.max(1,targetSeconds,weightOf(sorted[0]))
  const needed=Math.ceil(total/effectiveTarget)
  const count=Math.max(1,Math.min(maxShards,sorted.length,needed))
  const buckets=Array.from({length:count},(_,i)=>({id:String(i+1),names:[],load:0}))
  for(const name of sorted){
    let best=buckets[0]
    for(const b of buckets)if(b.load<best.load)best=b
    best.names.push(name)
    best.load+=weightOf(name)
  }
  return buckets.filter(b=>b.names.length).map(b=>({id:b.id,names:b.names.join(' '),count:b.names.length,estSeconds:b.load}))
}

function isHeadlessOrMountOnly(name){
  const txt=readFileSync(join(root,'qa',name+'.mjs'),'utf8')
  const headless=txt.includes('./headlessDom.mjs')&&!txt.includes('./harness.mjs')&&!txt.includes('./mount.mjs')
  const mountOnly=/from\s+['"]\.\/mount\.mjs['"]/.test(txt)&&
    !/\b(?:openGame|loadGame|freshStandalone|standalone)\b|Zaporizhzhia\.html|dist\/index/.test(txt)
  return headless||mountOnly
}

// Files that can affect touch controls, mobile HUD layout, speedometer clearance,
// driving/walking input, or desktop/touch mode switching checked by qa/mobile.mjs.
const MOBILE_PATHS=new RegExp([
  '^(?:index\\.html|package\\.json|pnpm-lock\\.yaml)$',
  '^src/(?:game\\.css|styles/)',
  '^src/(?:main|control|controlIcons|appShell|launch|launchPolicy|i18n|oldSafari|mobileModelUrl)\\.ts$',
  '^src/(?:joystick|touchGuard|padMenu|gamepad|hudText|cityHud|speedView|keyHints)\\.ts$',
  '^src/(?:menu|menuTheme|pauseMenu|driveMenu|lobby|welcome|installPrompt|androidApp)\\.ts$',
  '^src/(?:motion|keyboardDrive|nitro|takeCar|playerLook|walker|walkerView|firstDrive|driverSeat)\\.ts$',
  '^qa/(?:mobile|speedometer|placeMenu)\\.mjs$',
].join('|'))

export function needsMobileCheck(tier,changed){
  if(tier==='T2')return true
  if(tier==='T0')return false
  return changed.some(file=>MOBILE_PATHS.test(file.replace(/^\.\//,'')))
}

// Guard measures the built game bundle, GPU/JS memory, and rendered views.
// Pure server (relay/), docs, or unrelated QA plumbing cannot change those metrics.
const GUARD_INPUTS=/^(?:src|assets|data)\/|^(?:index\.html|package\.json|pnpm-lock\.yaml|[^/]+\.mjs)$|^qa\/(?:guard|gpuMemory|harness)/

export function needsGuardCheck(tier,changed){
  if(tier==='T0')return false
  return changed.some(file=>GUARD_INPUTS.test(file.replace(/^\.\//,'')))
}

export async function buildCiPlan({base='origin/main',maxShards=10,includeSweeps=false}={}){
  const manifest=JSON.parse(readFileSync(join(root,'qa/scripts.json'),'utf8'))
  const scripts=new Map(Object.entries(manifest.scripts))
  const ref=execFileSync('git',['rev-parse','--verify','--end-of-options',base+'^{commit}'],{cwd:root,encoding:'utf8'}).trim()
  const changed=changedFiles(ref)
  const risk=classifyRisk(changed)

  const specs=globSync('qa/*.spec.ts',{cwd:root}).sort()
  const graph=importGraph()
  const specPlan=changed.length?await selectSpecs(specs,changed,graph):{files:[],bench:false}

  const runnable=[...scripts].filter(([,e])=>!e.manual).map(([n])=>n)
  const entries=runnable.map(n=>'qa/'+n+'.mjs')
  const inputs=await graph(entries).catch(()=>undefined)
  if(inputs){
    for(const [file,input] of Object.entries(inputs)){
      if(!/^qa\/.*\.(mjs|ts)$/.test(file))continue
      for(const path of runtimeFiles(readFileSync(join(root,file),'utf8'),file))input.imports.push({path})
    }
  }
  const sources=new Map(runnable.map(n=>[n,readFileSync(join(root,'qa',n+'.mjs'),'utf8')]))
  const skipped=new Map()
  const plan=changed.length?browserPlan(scripts,changed,inputs,sources,{includeSweeps,skipped}):new Map()

  const runSpecs=specPlan.files.length>0||Boolean(specPlan.bench)
  const runGuard=needsGuardCheck(risk.tier,changed)
  // Run the parallel Mobile matrix on T2, on UI/touch/input edits, or whenever
  // browserPlan selected `mobile` directly (e.g. a T0 CSS edit in src/styles/).
  const runMobile=needsMobileCheck(risk.tier,changed)||plan.has('mobile')

  // Timing scripts rely on wall-clock FPS and are noisy on shared Linux SwiftShader runners.
  // Skip `mobile` and `guard` inside browser shards when their parallel matrices already run.
  const selected=[...plan.keys()].filter(n=>
    !scripts.get(n)?.timing&&
    !(runMobile&&n==='mobile')&&
    !(runGuard&&n==='guard')
  )
  const skippedTiming=[...plan.keys()].filter(n=>scripts.get(n)?.timing)
  const shards=packShards(selected,maxShards)

  const selectedNeedsBuild=selected.some(n=>!isHeadlessOrMountOnly(n))
  const needsBuild=runGuard||runMobile||selectedNeedsBuild

  return {
    base:ref,
    tier:risk.tier,
    label:risk.label,
    changedCount:changed.length,
    runSpecs,
    specCount:specPlan.files.length,
    runGuard,
    runMobile,
    needsBuild,
    hasShards:shards.length>0,
    scriptCount:selected.length,
    shards,
    skippedSweeps:[...skipped.keys()].sort(),
    skippedTiming:skippedTiming.sort(),
  }
}

export function listSweeps(){
  const manifest=JSON.parse(readFileSync(join(root,'qa/scripts.json'),'utf8'))
  return Object.entries(manifest.scripts).filter(([,e])=>e.sweep&&!e.manual).map(([n])=>n).sort()
}

if(import.meta.main){
  const argv=process.argv.slice(2)
  if(argv.includes('--all-sweeps')){
    console.log(JSON.stringify({sweeps:listSweeps()}))
    process.exit(0)
  }
  const includeSweeps=argv.includes('--sweeps')
  const shardIdx=argv.indexOf('--shards')
  const maxShards=shardIdx>=0?Number(argv[shardIdx+1]):10
  if(!Number.isSafeInteger(maxShards)||maxShards<1)throw Error('--shards needs a positive integer')
  const base=argv.find((a,i)=>!a.startsWith('--')&&argv[i-1]!=='--shards')??'origin/main'
  const plan=await buildCiPlan({base,maxShards,includeSweeps})
  console.log(JSON.stringify(plan))
}
