// game.css styles the shell and HUD. A CLI argument called "game" usually
// holds an HTML path, so it cannot tell us whether a survey exercises CSS.
const ui=new Set(['arrival','changeRequestPanel','chatDelivery','controlInterruptions',
  'firstDrive','games','launchGate','mapDrag','mobile','mobileMenu','mobileShare'])
const layout=/game\.css|getComputedStyle|getBoundingClientRect|\.boundingBox\(|\b(?:client|scroll|offset)(?:Width|Height)\b/
export function mentionsSource(file,name,text){
  if(file==='src/game.css'||file.startsWith('src/styles/'))return ui.has(name)||layout.test(text)
  const parts=file.split('/')
  let stem=parts.pop().replace(/\.[^.]+$/,'')
  if(text.includes(file))return true
  if(coverage.has(file))return false
  if(stem==='index')stem=parts.pop()??''
  if(stem.length<4)return false
  return name===stem||new RegExp('\\b'+stem.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(text)
}

// Registry names occur in unrelated code (geometry.index, jump(place)).
// Exercise the rendered paths even when the script only talks to window.sim.
const coverage=new Map([
  ['src/places/entrances/index.ts',new Set(['archPassage','archDrive','porches','porchSupports','people','walkGuide'])],
  ['src/places/index.ts',new Set(['landmarkReach','cityRound','streetSurvey'])],
  ['src/places/place.ts',new Set(['landmarkReach','cityRound','streetSurvey','archPassage'])]
])

const gameInputs=/^(src|assets|data)\/|^(index\.html|build\.mjs|cityPayload\.mjs|indexedPayload\.mjs|payloadCache\.mjs|aerialPreview\.mjs|openingCity\.mjs|browserTarget\.mjs|inlineWorker\.mjs)$/

// esbuild cannot see paths inside mount snippets or filesystem reads.
const computed=new Map([
  ['qa/hairCards.mjs',['bob02','short03','short04','ponytail01'].map(n=>'assets/'+n+'.webp')],
  ['qa/facadeBake.mjs',['assets/brick_wall_diffuse.webp',
    ...['brick_n','brick_r','plaster_n','plaster_r','stone_r'].map(n=>'assets/masonry_'+n+'.webp')]]
])
export function runtimeFiles(text,entry=''){
  const files=new Set(computed.get(entry))
  // Ignore usage examples in mount.mjs without dropping embedded imports.
  text=text.replace(/^\s*\/\/.*$/gm,'')
  for(const [,file] of text.matchAll(/['"`](?:\.\.?\/)?((?:src|data|qa|assets)\/[\w./-]+|index\.html)['"`]/g)){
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

export function browserPlan(scripts,changed,inputs,sources){
  const reasons=new Map()
  const add=(name,why)=>{if(!reasons.has(name))reasons.set(name,why)}
  const files=new Set(changed)
  for(const [name,text] of sources){
    const entry='qa/'+name+'.mjs'
    if(!inputs?.[entry]){
      if(changed.some(f=>gameInputs.test(f)||f.startsWith('qa/')))add(name,'incomplete import graph')
      continue
    }
    for(const file of dependencies(entry,inputs)){
      if(files.has(file)){add(name,'imports '+file);break}
    }
    for(const file of changed){
      if(reasons.has(name))break
      if(coverage.get(file)?.has(name))add(name,'covers '+file)
      else if(/^(src|data)\//.test(file)&&mentionsSource(file,name,text))add(name,'checks '+file)
    }
  }
  const game=changed.some(f=>gameInputs.test(f))
  const runner=changed.some(f=>/^qa\/(run|browserSelection|browserProgress)\.mjs$/.test(f))
  if(game||runner)for(const name of sources.keys())if(scripts.get(name).smoke)add(name,game?'smoke for game changes':'smoke for runner changes')
  return reasons
}
