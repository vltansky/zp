// Computes a balanced GitHub Actions shard plan from the current branch diff.
//   node qa/ciShard.mjs [base] [--shards N] [--sweeps]
//     [--scripts a,b,c|none] [--guard auto|smoke|full] [--mobile auto|on|off] [--reason "..."]
//   node qa/ciShard.mjs --all-sweeps
import {execFileSync} from 'node:child_process'
import {globSync,readFileSync} from 'node:fs'
import {availableParallelism,loadavg} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {changedFiles,importGraph,selectSpecs} from './affectedSpecs.mjs'
import {browserPlan,runtimeFiles} from './browserSelection.mjs'
import {classifyRisk} from './gatePlan.mjs'
import {queueSnapshot} from './schedule.mjs'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')

// Approximate seconds on 4-core Linux SwiftShader (updated from CI run 53205985562
// with noRaster:'runner'). Only affects shard balancing, never which checks run.
export const scriptWeights=new Map([
  ['retailSurvey',2700],['roam',1350],['people',700],
  ['games',580],['browser',580],['realism',580],['peerArrival',565],['radioRender',500],
  ['peerCrowd',405],['roads',385],['traffic',360],['changeRequestGame',250],
  ['islandCourt',230],['publicDrive',220],['bond',200],['plinthSurvey',200],
  ['gate',190],['arrival',190],['subwayCrowd',170],['porchSurvey',150],
  ['launchGate',145],['atlasBrowser',120],['housing',115],['lobby',110],
  ['plates',110],['shopCoverage',100],['arrivalSetup',100],['shopMovement',90],
  ['polyakRoute',90],['balconies',85],['polyakBoarding',80],['layerAudit',70],
  ['mobileMenu',65],['mobile',60],['radio',50],['shopWalkAudit',50],
  ['heldCity',45],['yardTrees',45],['roadsideTrees',45],['terraceSurvey',45],
  ['canopyAudit',40],['benches',40],['lampSleeves',40],['archPassage',30],
])

export function packShards(names,maxShards=10,weights=scriptWeights,targetSeconds=360){
  const list=[...names]
  if(!list.length)return []
  const weightOf=name=>weights.get(name)??45
  const sorted=list.sort((a,b)=>weightOf(b)-weightOf(a)||a.localeCompare(b))
  const target=Math.max(1,targetSeconds)
  // Give each script >= target its own shard slot so one giant outlier (e.g. retailSurvey)
  // never inflates the target and crams the remaining scripts into 45-min timeouts.
  const heavyCount=sorted.filter(name=>weightOf(name)>=target).length
  const restTotal=sorted.filter(name=>weightOf(name)<target).reduce((sum,name)=>sum+weightOf(name),0)
  const needed=heavyCount+Math.ceil(restTotal/target)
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

// Fail-safe allowlist of non-3D T1 files: chat, multiplayer, voice, radio/audio,
// telemetry, accounts, menus/HUD/styles/touch/input, photos, and app shell.
// Any src/ file NOT matching this pattern (landmarks, places, meshes, city world,
// vehicles, props, etc.) automatically gets full 5-shard Guard.
const NON_3D_FILE=new RegExp([
  '^(?:docs|skills|adr|changes|relay|\\.github)/',
  '^qa/(?!guard|gpuMemory|harness)',
  '^src/(?:en|styles)/',
  '^src/game\\.css$',
  '^src/(?:main|control|controlIcons|appShell|launch|launchPolicy|i18n|oldSafari|mobileModelUrl|types|planar|carCoat)\\.ts$',
  '^src/(?:joystick|touchGuard|padMenu|gamepad|hudText|cityHud|speedView|keyHints)\\.ts$',
  '^src/(?:menu|menuTheme|pauseMenu|driveMenu|lobby|welcome|installGame|installPrompt|androidApp|autoReload|newRelease|loadingTips|awayNote)\\.ts$',
  '^src/(?:multiplayer|together|npcSync|peerWarmup|peerDrive|peerCrowd|peerCars|hostPace|pageKill|pageRetirement|replacedPage)\\.ts$',
  '^src/(?:chat|voice|audio|radio|music|sound|nitroSound|transitSound|tramBell|telemetry|account|playerAccount|playerProfile|playerSave|playerScore|playerStats|playerBadges|playerCount|loginRecovery|referral|moderation|wixRequests|aiAssistants|aiContribute|photo|album|addressSearch|addressAliases|addressPanel|navigation|itinerary|bestTime|lastVisit|lesson|manners|activities|uploadOnce)[A-Za-z0-9]*\\.ts$',
].join('|'))

export const FULL_GUARD_PARTS=['files phone','day:courtyard,avenue','day:car','dark','winter']
export const SMOKE_GUARD_PARTS=['files phone']

export function needsGuardCheck(tier,changed){
  if(tier==='T0')return false
  return changed.some(file=>GUARD_INPUTS.test(file.replace(/^\.\//,'')))
}

// Determines Guard coverage:
// - 'none': T0 or no game/build/guard files changed (e.g. pure relay/ or CI plumbing).
// - 'smoke': non-3D T1 edits (chat, MP, audio, HUD, menus, accounts, telemetry) -> `files phone` (~3m, 1 runner).
// - 'full': T2, any 3D/world/place/asset/data/build/guard file, or explicit `--guard full` -> all 5 shards.
// T2 is locked to 'full'; game-touching T1 can never downgrade below 'smoke'.
export function resolveGuardMode(tier,changed,override='auto'){
  if(!['auto','smoke','full'].includes(override))throw Error(`Unknown --guard mode "${override}" (use auto, smoke, or full)`)
  if(!needsGuardCheck(tier,changed))return override==='full'&&tier!=='T0'?'full':'none'
  if(tier==='T2')return 'full'
  if(override==='full')return 'full'
  if(override==='smoke')return 'smoke'
  const allNon3d=changed.length>0&&changed.every(file=>NON_3D_FILE.test(file.replace(/^\.\//,'')))
  return allNon3d?'smoke':'full'
}

export function planSpecShards(specCount,runSpecs){
  if(!runSpecs)return []
  const count=specCount>350?3:specCount>80?2:1
  return Array.from({length:count},(_,i)=>`${i+1}/${count}`)
}

export function resolveScriptsOverride(override,scripts){
  if(override==null||override==='')return null
  const trimmed=String(override).trim()
  if(!trimmed)return null
  if(trimmed==='none')return []
  const list=[...new Set(trimmed.split(/[,\s]+/).map(s=>s.trim()).filter(Boolean))]
  const unknown=list.filter(name=>!scripts.has(name)||scripts.get(name)?.manual)
  if(unknown.length)throw Error(`Unknown or manual script(s) in --scripts: ${unknown.join(', ')}`)
  return list
}

export function liveMachineState(){
  const cores=Math.max(1,availableParallelism())
  return {queue:queueSnapshot(),loadRatio:+(loadavg()[0]/cores).toFixed(2),cores}
}

// Decides whether local execution (fast Metal GPU + 12 cores when idle) or
// GitHub Actions offload (parallel Linux SwiftShader, 0% Mac load) is faster.
export function recommendExecution({tier,specCount=0,scriptCount=0,guardMode='none',runMobile=false,queue={running:0,waiting:0,busyCpu:false,busyBrowser:false,hasExclusive:false},loadRatio=0}){
  if(tier==='T0'&&guardMode==='none'&&!runMobile&&scriptCount<=1){
    return {target:'local',reason:'T0 lightweight check — seconds locally, CI setup overhead not worth it'}
  }
  if(queue.hasExclusive||queue.waiting>0||queue.busyBrowser||loadRatio>=0.75){
    return {target:'ci',reason:`local host busy (queue running=${queue.running}, waiting=${queue.waiting}, load=${loadRatio}) — CI avoids local contention`}
  }
  if(guardMode==='full'||runMobile||specCount>80||scriptCount>=4){
    return {target:'ci',reason:'heavy multi-check workload — parallel GitHub Actions runners finish faster and leave Mac idle'}
  }
  if(guardMode==='none'&&!runMobile&&specCount<=80&&scriptCount<=2){
    return {target:'local',reason:'idle Mac + small workload — local GPU/CPU beats CI startup overhead'}
  }
  return {target:'ci',reason:'offload guard/browser checks to CI so parallel agents keep the Mac free'}
}

export async function buildCiPlan({base='origin/main',maxShards=10,includeSweeps=false,scriptsOverride=null,guardOverride='auto',mobileOverride='auto',reason=''}={}){
  if(!['auto','on','off'].includes(mobileOverride))throw Error(`Unknown --mobile mode "${mobileOverride}" (use auto, on, or off)`)
  const manifest=JSON.parse(readFileSync(join(root,'qa/scripts.json'),'utf8'))
  const scripts=new Map(Object.entries(manifest.scripts))
  const ref=execFileSync('git',['rev-parse','--verify','--end-of-options',base+'^{commit}'],{cwd:root,encoding:'utf8'}).trim()
  const changed=changedFiles(ref)
  const risk=classifyRisk(changed)

  const specs=globSync('qa/*.spec.ts',{cwd:root}).sort()
  const graph=importGraph()
  const specPlan=changed.length?await selectSpecs(specs,changed,graph):{files:[],bench:false}

  const explicitScripts=resolveScriptsOverride(scriptsOverride,scripts)
  const skipped=new Map()
  let candidateNames=[]
  if(explicitScripts!==null){
    candidateNames=explicitScripts
  }else{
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
    const plan=changed.length?browserPlan(scripts,changed,inputs,sources,{includeSweeps,skipped}):new Map()
    candidateNames=[...plan.keys()]
  }

  const runSpecs=specPlan.files.length>0||Boolean(specPlan.bench)
  const specShards=planSpecShards(specPlan.files.length,runSpecs)
  const guardMode=resolveGuardMode(risk.tier,changed,guardOverride)
  const runGuard=guardMode!=='none'
  const guardParts=guardMode==='full'?FULL_GUARD_PARTS:guardMode==='smoke'?SMOKE_GUARD_PARTS:[]

  // T2 locks Mobile on. On T1, agent may explicitly set --mobile on|off; in auto
  // mode Mobile runs when UI/touch/input files changed or `mobile` was selected.
  const autoMobile=needsMobileCheck(risk.tier,changed)||candidateNames.includes('mobile')
  const runMobile=risk.tier==='T2'?true:mobileOverride==='on'?true:mobileOverride==='off'?false:autoMobile

  // Timing scripts rely on wall-clock FPS and are noisy on shared Linux SwiftShader runners.
  // Skip `mobile` and `guard` inside browser shards when their parallel matrices already run.
  const selected=candidateNames.filter(n=>
    !scripts.get(n)?.timing&&
    !(runMobile&&n==='mobile')&&
    !(runGuard&&n==='guard')
  )
  const skippedTiming=candidateNames.filter(n=>scripts.get(n)?.timing)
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
    specShards,
    runGuard,
    guardMode,
    guardParts,
    runMobile,
    needsBuild,
    hasShards:shards.length>0,
    scriptCount:selected.length,
    shards,
    scoped:explicitScripts!==null||guardOverride!=='auto'||mobileOverride!=='auto',
    reason:String(reason||'').trim(),
    skippedSweeps:[...skipped.keys()].sort(),
    skippedTiming:skippedTiming.sort(),
  }
}

export function listSweeps(){
  const manifest=JSON.parse(readFileSync(join(root,'qa/scripts.json'),'utf8'))
  return Object.entries(manifest.scripts).filter(([,e])=>e.sweep&&!e.manual).map(([n])=>n).sort()
}

function readFlag(argv,name){
  for(let i=0;i<argv.length;i++){
    if(argv[i]===name)return argv[i+1]??''
    if(argv[i].startsWith(name+'='))return argv[i].slice(name.length+1)
  }
  return undefined
}

if(import.meta.main){
  const argv=process.argv.slice(2)
  if(argv.includes('--all-sweeps')){
    console.log(JSON.stringify({sweeps:listSweeps()}))
    process.exit(0)
  }
  const includeSweeps=argv.includes('--sweeps')
  const rawShards=readFlag(argv,'--shards')
  const maxShards=rawShards!==undefined?Number(rawShards):10
  if(!Number.isSafeInteger(maxShards)||maxShards<1)throw Error('--shards needs a positive integer')
  const scriptsOverride=readFlag(argv,'--scripts')
  const guardOverride=readFlag(argv,'--guard')||'auto'
  const mobileOverride=readFlag(argv,'--mobile')||'auto'
  const reason=readFlag(argv,'--reason')??''
  const valueFlags=new Set(['--shards','--scripts','--guard','--mobile','--reason'])
  const base=argv.find((a,i)=>!a.startsWith('--')&&!valueFlags.has(argv[i-1]))??'origin/main'
  const plan=await buildCiPlan({base,maxShards,includeSweeps,scriptsOverride,guardOverride,mobileOverride,reason})
  console.log(JSON.stringify(plan))
}
