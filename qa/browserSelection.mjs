// game.css styles the shell and HUD. A CLI argument called "game" usually
// holds an HTML path, so it cannot tell us whether a survey exercises CSS.
const ui=new Set(['arrival','changeRequestPanel','chatDelivery','controlInterruptions',
  'firstDrive','games','launchGate','mapDrag','mobile','mobileMenu','mobileShare'])
const layout=/game\.css|getComputedStyle|getBoundingClientRect|\.boundingBox\(|\b(?:client|scroll|offset)(?:Width|Height)\b/
export function mentionsSource(file,name,text){
  if(file==='src/game.css')return ui.has(name)||layout.test(text)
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
    const reachable=new Set([entry])
    for(const file of reachable){
      if(files.has(file)){add(name,'imports '+file);break}
      for(const dep of inputs[file]?.imports??[])if(!dep.external)reachable.add(dep.path)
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
