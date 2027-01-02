// Compose the normal commands so capture, validation and handoff have one owner.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,globSync,readFileSync,realpathSync,renameSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {problems} from './cityFacts.mjs'
import {floorReview} from './placeFloorReview.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
function save(file,data,indent=2){
  const tmp=file+'.'+process.pid
  writeFileSync(tmp,JSON.stringify(data,null,indent)+'\n',{flag:'wx'})
  renameSync(tmp,file)
}

function task(path){
  const dir=realpathSync(path??read('node_modules/.cache/zp-place/current.json'))
  const s=read(join(dir,'task.json'))
  assert.equal(s.root,realpathSync('.'),'Use the original worktree')
  assert(!s.pending,'Incomplete baseline. Run pnpm place resume --dir '+dir)
  assert(!existsSync(join(dir,'handoff.json')),'Task finished. Use status or start another task')
  return {dir,s}
}

const round=x=>Math.round(x*100)/100
// Project all corners onto the longest edge and its normal. For a non-rectangular
// building these are enclosing spans, not a claim about actual wall lengths.
export function footprint(p){
  const edges=p.map(([x,z],edge)=>{
    const [u,v]=p[(edge+1)%p.length]
    return {edge,dx:u-x,dz:v-z,length:Math.hypot(u-x,v-z)}
  }).sort((a,b)=>b.length-a.length)
  const {dx,dz,length}=edges[0]
  assert(length>0,'Degenerate footprint')
  const span=(a,b)=>{
    const offsets=p.map(([x,z])=>(a*x+b*z)/length)
    return round(Math.max(...offsets)-Math.min(...offsets))
  }
  return {spansM:[span(dx,dz),span(-dz,dx)],axisDegreesFromXToZ:round((Math.atan2(dz,dx)*180/Math.PI+180)%180),
    longestEdges:edges.slice(0,4).map(({edge,length})=>({edge,metres:round(length)}))}
}

const testPath=/^qa\/[\w.-]+\.spec\.ts$/
function testsFor(ways){
  // Include any specs generated *after* the initial survey.
  const ids=ways.filter(way=>Number.isSafeInteger(way)&&Math.abs(way)>=1000)
  if(!ids.length)return []
  const match=new RegExp('(?<![-0-9])(?:'+ids.join('|')+')(?![0-9])')
  return globSync('qa/*.spec.ts').filter(file=>testPath.test(file)&&match.test(readFileSync(file,'utf8'))).sort()
}
function defaults(paths){
  return paths.length?paths:['qa/placeRegistry.spec.ts']
}

// Keep each observation intact, including uncertain counts, unreadable details,
// rights and capture dates. The full survey retains outlines and camera metadata.
export function compactCard(card){
  const {way,addresses,name,levels,floorsFrom,wall,wallFrom,observations,views,code,tests,notes,missing,ambiguous}=card
  return {way,addresses,name,levels,floorsFrom,wall,wallFrom,observations,views:views?.map(v=>v.id),
    code,tests,notes,missing,ambiguous,floorReview:floorReview(card)}
}

export function brief(dir,s){
  const poses=read(join(dir,'poses.json'))
  const base={target:s.target,way:s.way,kind:s.kind,base:s.base,baseline:s.startCapture?.sheet,
    cameras:poses.map(({id,x,z,yaw,pitch,fov})=>({id,x,z,yaw,pitch,fov})),audit:!!s.audit}
  if(s.ways)return {...base,ways:s.ways,packet:join(s.survey,'packet.json'),evidence:s.evidence,route:'street'}
  if(s.spot)return {...base,route:'custom',spot:s.spot,tests:defaults([])}
  const a=read(join(dir,'survey/inspect.json'))
  assert.equal(a.way,s.way,'Wrong survey')
  const {way,addresses,name,type,at,area,levels,wall,entrances,similar,aerial,views}=a
  const code=a.code??[]
  const owner=code.find(p=>/^src\/places\/.+\.ts:/.test(p))
  const route=owner?'inspect existing module':s.kind==='height'?'generate levels':
    s.kind==='storefront'?'generate storefronts from 2016 evidence':'custom'
  const sources=[...a.local,...a.photos,...a.references]
  const tests=(a.tests??[]).map(p=>p.split(':')[0]).filter(p=>testPath.test(p))
  return {...base,way,addresses,addressHints:a.addressPins?.slice(0,3).map(p=>p.labels?.[0]),
    name,type,at,area,levels,floorsFrom:a.floorsFrom,wall,wallFrom:a.wallFrom,entrances,...footprint(a.outline),
    route,owner,code:code.slice(0,4),notes:a.notes?.slice(0,3),similar,template:'docs/place-generate.md',
    tests:defaults(tests),aerial,views,sourceCount:sources.length,
    sources:sources.slice(0,5).map(({captured,source,rights,local,manifest,side,findings,occluded,at,heading})=>
      ({captured,source,rights,local,manifest,side,findings,occluded,at,heading})),
    facts:a.observations,floorReview:floorReview(a),
    flags:{conflicts:a.conflicts.length,unknown:a.unknown.length,unreadable:a.unreadable.length,
      discrepancies:a.discrepancies.map(({fact,value,drawn})=>({fact,value,drawn}))},survey:'survey/inspect.json'}
}

export function recordFacts(file,way){
  const data=read(file)
  const issues=problems(data)
  assert(!issues.length,issues.join('\n'))
  assert(data.items.every(o=>Array.isArray(way)?way.includes(o.way):o.way===way),'Observations must belong to this building')
  const saved=join('qa/seen',data.batch+'.json')
  if(existsSync(saved)){
    assert.deepEqual(read(saved),data,'Batch already exists with different observations')
    return
  }
  execFileSync(process.execPath,['qa/city.mjs','add',resolve(file)],{stdio:'inherit'})
}

// buildKey already protects game inputs at finish. Also bind the review to the
// city observations, targeted tests and comparison sheet shown to the reviewer.
function reviewKey(verify){
  const h=createHash('sha256')
  for(const file of [...globSync('qa/seen/*.json').sort(),...verify.tests,verify.sheet])
    h.update(file+'\0').update(readFileSync(file))
  return h.digest('hex')
}

export async function runPipeline(phase,args,run){
  if(phase==='reconstruct'){
    const resume=args[0]==='--dir'||args[0]?.startsWith('--dir=')
    // Forward the target verbatim. start and city inspect each handle signed IDs and x,z.
    const path=resume?parseArgs({args,options:{dir:{type:'string'}}}).values.dir:await run(['start',...args])
    assert(path,'Missing task directory')
    const {dir,s}=task(path),data=brief(dir,s),file=join(dir,'brief.json')
    save(file,data,0)
    if(s.survey)console.log(JSON.stringify({way:s.way,brief:file,views:data.cameras.length}))
    else console.log({brief:file,route:data.route,spansM:data.spansM,tests:data.tests,baseline:data.baseline})
    return dir
  }
  assert.equal(phase,'complete')
  const finish=['result','note','source','review','change','view']
  const options=Object.fromEntries([...finish,'dir','refs','observations'].map(k=>[k,{type:'string'}]))
  options.test={type:'string',multiple:true}
  const {values:v}=parseArgs({args,options})
  const {dir,s}=task(v.dir)
  v.result??='verified'
  const close=()=>run(['finish','--dir',dir,...finish.filter(k=>v[k]!==undefined).map(k=>'--'+k+'='+v[k])])
  if(v.result!=='verified'){
    assert(!v.test&&!v.refs&&!v.observations,'Use city add separately for unverified observations')
    return close()
  }
  assert(!s.audit&&s.startCapture,'A verified handoff requires a captured baseline')
  const review=join(dir,'review.json')
  if(v.review!==undefined){
    assert(s.verify&&existsSync(review),'Run complete without --review first, then inspect the comparison')
    assert(!v.observations&&!v.test&&!v.refs,'Do not change inputs at review. Run complete without --review again')
    const record=read(review)
    assert(record.folder===s.verify.folder&&record.key===reviewKey(s.verify),'Review inputs changed. Run complete without --review again')
    return close()
  }
  assert(!v.change&&!v.view&&!v.note&&!v.source,'Pass finish options with --review after checking the comparison')
  const tests=v.test??defaults(testsFor(s.ways??[s.way]))
  assert(tests.every(p=>testPath.test(p)&&existsSync(p)),'Expected an existing qa/*.spec.ts with each --test')
  if(v.observations)recordFacts(v.observations,s.ways??s.way)
  await run(['verify','--dir',dir,...tests.map(p=>'--test='+p),...(v.refs?['--refs='+v.refs]:[])])
  const {verify}=task(dir).s
  save(review,{folder:verify.folder,key:reviewKey(verify),sheet:verify.sheet,tests,checks:verify.checks})
  console.log({review,sheet:verify.sheet,overview:verify.overview,checks:verify.checks,
    next:'Check source, second view, passage, LOD and independent review. Then run pnpm place complete --dir '+dir+' --source "…" --review "…" --note "…"'})
}
