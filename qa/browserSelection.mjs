// game.css styles the shell and HUD. A CLI argument called "game" usually
// holds an HTML path, so it cannot tell us whether a survey exercises CSS.
const ui=new Set(['arrival','changeRequestPanel','chatDelivery','controlInterruptions',
  'firstDrive','games','launchGate','mapDrag','mobile','mobileMenu','mobileShare'])
const layout=/game\.css|getComputedStyle|getBoundingClientRect|\.boundingBox\(|\b(?:client|scroll|offset)(?:Width|Height)\b/
const styleTargets=new Map([
  ['src/styles/chat.css',new Set(['chatDelivery','chatNotices','cafeTabs','cityTabs','mobileMenu'])],
  ['src/styles/welcome.css',new Set(['welcome','arrival','launchGate','mobile'])],
  ['src/styles/spawnPicker.css',new Set(['arrival','arrivalSetup','welcome','mobile'])],
  ['src/styles/photo.css',new Set(['photoSharing','excursions','mobileShare','accountDeletion'])],
  ['src/styles/touch.css',new Set(['mobile','mobileMenu','mobileShare','controlInterruptions','landscape'])],
  ['src/styles/mobileLayout.css',new Set(['mobile','mobileMenu','mobileShare','landscape','games'])],
  ['src/styles/compactHud.css',new Set(['mobile','mobileMenu','landscape'])],
  ['src/styles/cityMenu.css',new Set(['mobileMenu','mapDrag','mapPeople','changeRequestPanel','games','accountRoles','accountReferrals'])],
  ['src/styles/loading.css',new Set(['arrival','launchGate','welcome'])],
  ['src/styles/overlook.css',new Set(['arrival','arrivalSetup','welcome'])],
  ['src/styles/fireworks.css',new Set(['cityRound','arrival','mobile'])],
  ['src/styles/rally.css',new Set(['cityRound','arrival','mobile'])],
])
// Common JS, Playwright and English words match dozens of unrelated scripts as
// bare tokens (page.screenshot, page.route, import.meta.main, "still", etc.).
// For these stems, require explicit file mention, matching script name, or sim.<stem>.
const genericStems=new Set([
  'main','control','screenshot','still','street','light','menu','photo','models','buildings',
  'world','city','player','frame','route','drive','scene','text','model','build','draw',
  'places','district','survey','craft','music','clock','water','ground','sound','audio',
  'state','stage','panel','label','cache','queue','input','event','layer','items','roads',
  'trees','shops','walls','doors','views','index','types','traffic','game',
])
const isEnglishDict=file=>file==='src/enStart.ts'||file==='src/en.ts'||file.startsWith('src/en/')

export function mentionsSource(file,name,text){
  if(styleTargets.has(file))return styleTargets.get(file).has(name)||text.includes(file)
  if(file==='src/game.css'||file.startsWith('src/styles/'))return ui.has(name)||layout.test(text)
  if(text.includes(file))return true
  if(coverage.has(file))return false
  const code=text.replace(/^\s*\/\/.*$/gm,'')
  if(isEnglishDict(file)){
    return name==='welcome'||/\b(?:zp-lang|english|i18n)\b|lang['"]?\s*[:=]\s*['"]en['"]/.test(code)
  }
  const parts=file.split('/')
  const nested=parts.length>2
  let stem=parts.pop().replace(/\.[^.]+$/,'')
  if(stem==='index')stem=parts.pop()??''
  if(stem.length<4)return false
  if(name===stem)return true
  if(nested&&!file.endsWith('/index.ts'))return false
  const escaped=stem.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  if(genericStems.has(stem))return new RegExp('\\bsim\\.'+escaped+'\\b').test(code)
  return new RegExp('\\b'+escaped+'\\b').test(code)
}

// Registry names occur in unrelated code (geometry.index, jump(place)).
// Exercise the rendered paths even when the script only talks to window.sim.
const coverage=new Map([
  ['src/main.ts',new Set(['arrival','launchGate','firstDrive','gate','islandCourt','roads'])],
  ['src/places/entrances/index.ts',new Set(['archPassage','archDrive','porches','porchSupports','people','walkGuide'])],
  ['src/places/index.ts',new Set(['landmarkReach','cityRound','streetSurvey'])],
  ['src/places/place.ts',new Set(['landmarkReach','cityRound','streetSurvey','archPassage'])]
])

const gameInputs=/^(src|assets|data)\/|^(index\.html|build\.mjs|cityPayload\.mjs|indexedPayload\.mjs|payloadCache\.mjs|aerialPreview\.mjs|openingCity\.mjs|browserTarget\.mjs|inlineWorker\.mjs)$/

// Scheduler/runner plumbing mentions CLI script names (e.g. 'qa/specs.mjs')
// that are not runtime dependencies of browser scenarios importing acquire/browserTurns.
const plumbing=new Set(['qa/schedule.mjs','qa/affectedSpecs.mjs','qa/specs.mjs','qa/run.mjs'])

// esbuild cannot see paths inside mount snippets or filesystem reads.
const computed=new Map([
  ['qa/hairCards.mjs',['bob02','short03','short04','ponytail01'].map(n=>'assets/'+n+'.webp')],
  ['qa/facadeBake.mjs',['assets/brick_wall_diffuse.webp',
    ...['brick_n','brick_r','plaster_n','plaster_r','stone_r'].map(n=>'assets/masonry_'+n+'.webp')]]
])
export function runtimeFiles(text,entry=''){
  if(plumbing.has(entry))return new Set()
  const files=new Set(computed.get(entry))
  // Ignore usage examples in mount.mjs without dropping embedded imports.
  text=text.replace(/^\s*\/\/.*$/gm,'')
  for(const [,file] of text.matchAll(/['"`](?:\.\.?\/)?((?:src|data|qa|assets)\/[\w./-]+|index\.html)['"`]/g)){
    if(entry==='qa/mount.mjs'&&file==='src/game.css')continue
    if(!file.includes('..')&&/\.\w+$/.test(file))files.add(file)
  }
  for(const [,file] of text.matchAll(/new URL\(['"`](?:\.\/)?([\w.-]+\.json)['"`]/g))files.add('qa/'+file)
  // lawns and porches assemble qa/<name>.json from literal arguments.
  if(text.includes("'qa/'+name+'.json'")){
    for(const [,name] of text.matchAll(/(?:read|list)\('([\w-]+)'\)/g))files.add('qa/'+name+'.json')
  }
  return files
}

export function dependencies(entry,inputs){
  const reachable=new Set([entry])
  for(const file of reachable){
    for(const dep of inputs[file]?.imports??[])if(!dep.external)reachable.add(dep.path)
  }
  return reachable
}

// Shared QA infrastructure imported by many scripts should not pull in
// multi-minute full-city sweeps on --affected; dedicated qa/ helpers still do.
const sharedQa=new Set(['qa/harness.mjs','qa/mount.mjs','qa/servers.mjs','qa/schedule.mjs','qa/timing.mjs','qa/headlessDom.mjs','qa/headlessWorld.mjs','qa/headlessScene.mjs'])

function fileStem(file){
  const parts=file.split('/')
  let stem=parts.pop().replace(/\.[^.]+$/,'')
  if(stem==='index')stem=parts.pop()??''
  return stem
}

function sweepTrigger(name,meta,entry,changed,files,inputs){
  if(files.has(entry))return 'imports '+entry
  if(inputs?.[entry]){
    for(const dep of dependencies(entry,inputs)){
      if(dep.startsWith('qa/')&&!sharedQa.has(dep)&&files.has(dep))return 'imports '+dep
    }
  }
  const owners=meta?.owners
  if(owners?.length){
    const hit=changed.find(f=>owners.some(prefix=>f.startsWith(prefix)))
    if(hit)return 'owns '+hit
  }
  for(const file of changed){
    if(!/^(src|data)\//.test(file))continue
    const stem=fileStem(file)
    if(stem.length>=4&&stem===name)return 'checks '+file
  }
  return null
}

function recordSkipped(skipped,name,reason){
  if(!skipped)return
  if(skipped instanceof Map)skipped.set(name,reason)
  else if(Array.isArray(skipped))skipped.push(name)
}

export function browserPlan(scripts,changed,inputs,sources,{includeSweeps=false,skipped}={}){
  const reasons=new Map()
  const add=(name,why)=>{if(!reasons.has(name))reasons.set(name,why)}
  const files=new Set(changed)
  for(const [name,text] of sources){
    const entry='qa/'+name+'.mjs'
    const meta=scripts.get(name)
    let normal=null
    if(!inputs?.[entry]){
      if(changed.some(f=>gameInputs.test(f)||f.startsWith('qa/')))normal='incomplete import graph'
    }else{
      for(const file of dependencies(entry,inputs)){
        if(!files.has(file))continue
        // English dictionaries are reachable via src/i18n.ts from every tr() caller;
        // only direct imports match here and mentionsSource handles English-testing scripts.
        if(isEnglishDict(file)&&!inputs[entry].imports?.some(d=>!d.external&&d.path===file))continue
        normal='imports '+file;break
      }
      if(!normal){
        for(const file of changed){
          if(coverage.get(file)?.has(name)){normal='covers '+file;break}
          if(/^(src|data)\//.test(file)&&mentionsSource(file,name,text)){normal='checks '+file;break}
        }
      }
    }
    if(meta?.sweep){
      // City-wide sweeps transitively import core modules via headlessDom, so
      // --affected only runs them on direct qa/ helper, owner, or name matches unless --sweeps is set.
      const direct=sweepTrigger(name,meta,entry,changed,files,inputs)
      if(includeSweeps){
        const why=direct??normal
        if(why)add(name,why)
      }else if(direct){
        add(name,direct)
      }else if(normal){
        recordSkipped(skipped,name,normal)
      }
      continue
    }
    if(normal)add(name,normal)
  }
  const game=changed.some(f=>gameInputs.test(f))
  const runner=changed.some(f=>/^qa\/(run|browserSelection|browserProgress)\.mjs$/.test(f))
  if(game||runner)for(const name of sources.keys())if(scripts.get(name).smoke)add(name,game?'smoke for game changes':'smoke for runner changes')
  return reasons
}
