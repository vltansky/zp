// One local reconstruction task. See docs/place-workflow.md.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {closeSync,openSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,renameSync,realpathSync,existsSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {parseArgs} from 'node:util'
import {usageDelta,usageSnapshot} from './placeUsage.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
function save(file,data){
  const tmp=file+'.'+process.pid
  writeFileSync(tmp,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
  renameSync(tmp,file)
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const node=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
const pointer=resolve('node_modules/.cache/zp-place/current.json')
const help=`pnpm place references <ids.json> --release <id> --out <new-dir> [--cache <dir>] [--offline] [--discover]
pnpm place notes <dossier> <labels.json>
pnpm place district <ids.json> --out <new-dir> [--poses manifest.json] [--winter] [--roofs]
pnpm place specialist <task> <task> ... --out <new-dir>
pnpm place packet <ids.json> --evidence file
pnpm place street <packet-dir> [--plan wall|roof | --poses file] [--reuse prior-task] [--usage]
pnpm place survey <ids.json|inspect.json> [--queue [--group name] | --refs directory]
pnpm place reconstruct <way|x,z> [--survey directory] [start options] | reconstruct --dir task
pnpm place complete [--dir task] [--observations batch.json] [--test qa/name.spec.ts ...] [--refs dir] [finish options]
pnpm place queue add|next|ready|prepare|release|done|reopen|status (see docs/place-workflow.md)
pnpm place dashboard [--split ISO-date] [--json] [task-dir ...]
pnpm place start <way|x,z> [--poses file] [--refs dir] [--kind height|storefront|custom] [--usage] [--audit]
pnpm place start --spot <x,z> --poses file
pnpm place resume --dir task
pnpm place preview [--view id ...] | status | record [--dir task]
pnpm place verify [--test qa/name.spec.ts] [--dir task]
pnpm place finish --result verified|unchanged|unresolved --note text [--review text] [--source text] [--change "Українською" --view id] [--dir task]
pnpm place batch <task-dir> ...
pnpm place generate <json> [--apply]
See docs/place-workflow.md. Local only. No automatic commits or publication.`

export function summarize(rows){
  const groups={}
  for(const r of rows){
    const key=r.kind+'/'+r.result
    const g=groups[key]??={tasks:0,elapsedMs:0,metered:0,cached:0,uncached:0,output:0}
    g.tasks++
    g.elapsedMs+=r.elapsedMs
    if(!r.tokens)continue
    g.metered++
    for(const field of ['cached','uncached','output'])g[field]+=r.tokens[field]
  }
  return groups
}

export function validateFinish(s,v){
  if(!['verified','unchanged','unresolved'].includes(v.result)||!v.note?.trim())throw Error('Supply --result and --note')
  if(v.result==='verified'&&(!s.verify||!v.review?.trim()||!v.source?.trim()))
    throw Error('Run verify and supply --source and --review with independent review and passage checks')
  if(v.change&&(!v.view||v.result!=='verified'))throw Error('--change needs verified and --view')
}

// Changelog photos must come from the two verified game captures, even if a
// task is handed off and files in its temporary directory have since changed.
export async function checkEvidence(s,poses){
  const {fileHash}=await import('./placeBuild.mjs')
  const views=read(poses)
  for(const capture of [s.startCapture,s.verify]){
    const report=read(join(capture.folder,'results.json'))
    assert.equal(report.key,capture.key,'Capture key changed')
    assert.deepEqual(report.views,views,'Camera list changed')
    assert.deepEqual(report.rows.map(r=>r.id),views.map(v=>v.id),'Missing frames')
    for(const row of report.rows){
      assert.match(row.id,/^[a-z0-9_-]+$/i)
      assert.equal(fileHash(join(capture.folder,row.id+'.png')),row.sha256,'Frame changed: '+row.id)
    }
  }
}

async function main([phase,...args]){
  if(!phase||['help','--help','-h'].includes(phase))return console.log(help)
  if(phase==='reconstruct'||phase==='complete')return (await import('./placePipeline.mjs')).runPipeline(phase,args,main)
  if(['references','district','specialist','notes'].includes(phase)){
    const status=await (await import('./schedule.mjs')).install()
    if(status)throw Error('Cannot prepare place dependencies')
  }
  if(phase==='district')return (await import('./placeDistrict.mjs')).district(args)
  if(phase==='specialist')return (await import('./placeSpecialist.mjs')).specialist(args)
  if(phase==='notes')return (await import('./placeDossier.mjs')).notes(args)
  if(phase==='references')return (await import('./placeReferences.mjs')).references(args)
  if(phase==='packet')return (await import('./placeStreet.mjs')).packet(args)
  if(phase==='street'){
    const {values,positionals}=parseArgs({args,allowPositionals:true,options:{reuse:{type:'string'},plan:{type:'string'},poses:{type:'string'},usage:{type:'boolean'}}})
    assert(positionals.length===1,'Expected packet directory')
    return main(['reconstruct','street','--street',positionals[0],...(values.reuse?['--reuse',values.reuse]:[]),...(values.plan!==undefined?['--plan',values.plan]:[]),...(values.poses?['--poses',values.poses]:[]),...(values.usage?['--usage']:[])])
  }
  if(phase==='survey')return (await import('./placePlan.mjs')).survey(args)
  if(phase==='dashboard')return (await import('./placeDashboard.mjs')).dashboard(args)
  if(phase==='queue')return (await import('./placeQueue.mjs')).queue(args,main)
  if(phase==='generate')return node('qa/placeGenerate.mjs',...args)
  if(phase==='batch'){
    if(!args.length)throw Error('Pass task directories')
    const rows=[...new Set(args.map(d=>realpathSync(d)))].map(d=>read(join(d,'handoff.json')))
    console.log(JSON.stringify({tasks:rows.map(({target,ways,result,head,dirty,note,dir})=>({target,ways,result,head,dirty,note,dir})),groups:summarize(rows)},null,2))
    return
  }
  const fields={start:['street','reuse','plan','poses','refs','kind','spot','survey','research'],preview:['refs'],verify:['refs'],finish:['result','note','review','source','change','view'],status:[],resume:[],record:[]}
  if(!Object.hasOwn(fields,phase))throw Error(help)
  const options=Object.fromEntries(fields[phase].map(k=>[k,{type:'string'}]))
  if(phase==='preview')options.view={type:'string',multiple:true}
  if(phase==='verify')options.test={type:'string',multiple:true}
  if(phase==='start')options['refresh-on-miss']=options.usage=options.audit={type:'boolean'}
  else options.dir={type:'string'}
  if(phase==='start'&&/^-\d/.test(args[0]))args.push('--',args.shift())
  const {values:v,positionals}=parseArgs({args,options,allowPositionals:true})
  if(positionals.length!==(phase==='start'&&!v.spot?1:0))throw Error(help)
  const start=Date.now(),root=realpathSync('.')
  let dir,s
  if(phase==='start'){
    const target=v.spot??positionals[0],kind=v.kind??'custom'
    if(!['height','storefront','custom'].includes(kind))throw Error(help)
    if(v.spot!==undefined&&(!v.poses||!/^[-+]?\d+(?:\.\d+)?,[-+]?\d+(?:\.\d+)?$/.test(v.spot)))throw Error(help)
    const {checkReuse,attachResearch}=await import('./placePlan.mjs')
    checkReuse(target,v)
    const usage=v.usage?usageSnapshot():null
    dir=realpathSync(mkdtempSync(join(tmpdir(),'zp-place-')))
    if(!v.survey||!v.audit)console.log('Task',dir)
    const out=join(dir,'survey')
    let survey
    let street
    assert((v.plan===undefined&&v.reuse===undefined)||v.street,'--plan and --reuse need a street packet')
    if(v.street!==undefined){
      assert(target==='street'&&!v.spot&&!v.survey&&!v.research&&!v.audit&&!v.refs,'Invalid street options')
      survey=realpathSync(v.street)
      street=await (await import('./placeStreet.mjs')).loadStreet(survey,v.poses,v.plan)
    }else if(v.survey){
      const {reuseSurvey}=await import('./placeSurvey.mjs')
      try{
        reuseSurvey(v.survey,Number(target),out,{refs:v.refs})
        survey=realpathSync(v.survey)
      }catch(error){
        if(!v['refresh-on-miss']||existsSync(join(out,'inspect.json')))throw error
        console.warn('Inspecting afresh:',error.message)
      }
    }
    if(!v.spot&&!survey)node('qa/city.mjs','inspect',target,'--out',out,...(v.refs?['--refs',resolve(v.refs)]:[]))
    const way=street?street.ways[0]:v.spot?null:read(join(out,'inspect.json')).way
    if(v.research)await attachResearch(out,way,v.research)
    if(!v.spot&&!Number.isSafeInteger(way))throw Error('Missing way in inspect.json')
    if(v.reuse){
      const prior=read(join(v.reuse,'task.json'))
      assert(prior.root===root&&prior.survey===survey&&prior.startCapture,'Expected completed baseline from this street packet')
      assert.deepEqual(prior.ways,street.ways)
    }
    const poses=street?.poses??read(v.poses??join(dir,'survey/poses.json'))
    if(!Array.isArray(poses)||(!poses.length&&!v.audit))throw Error('No street view. Supply --poses with checked camera positions')
    save(join(dir,'poses.json'),poses)
    s={root,reuse:v.reuse?realpathSync(v.reuse):undefined,target:street?street.ways.join(','):target,kind,way,ways:street?.ways,evidence:street?.evidence,evidenceHash:street?.hash,survey,spot:v.spot,usage,start,audit:v.audit,base:git('rev-parse','HEAD')}
  }else{
    if(phase==='resume'&&!v.dir)throw Error('Supply --dir from the interrupted start')
    if(!v.dir&&!existsSync(pointer))throw Error('No current task. Use start or pass --dir')
    dir=realpathSync(v.dir??read(pointer))
    s=read(join(dir,'task.json'))
    if(s.root!==root)throw Error('Use the original worktree')
  }
  const file=join(dir,'task.json'),handoff=join(dir,'handoff.json'),poses=join(dir,'poses.json')
  if(phase==='resume'){
    if(!s.pending||s.startCapture||existsSync(handoff))throw Error('Only an interrupted start can resume')
    if(s.pending!==(await import('./placeBuild.mjs')).buildKey())throw Error('Baseline inputs changed. Restore the original revision before resuming')
    phase='start'
  }else if(s.pending)throw Error('Incomplete baseline. Run pnpm place resume --dir '+dir)
  if(phase==='status')return console.log(existsSync(handoff)?read(handoff):{dir,target:s.target,base:s.base,baseline:s.startCapture?.folder,preview:s.preview?.sheet,verified:s.verify?.sheet})
  if(phase==='record'){
    const row=read(handoff)
    if(!row.dirty)throw Error('Already recorded')
    if(git('status','--porcelain')||git('rev-parse','HEAD')===row.head)throw Error('Commit the reviewed files first in a clean tree')
    const {buildKey}=await import('./placeBuild.mjs')
    if(row.inputs!==buildKey())throw Error('Different game inputs. Review and verify again')
    row.head=git('rev-parse','HEAD')
    row.dirty=false
    save(handoff,row)
    console.log({head:row.head,handoff})
    return
  }
  if(existsSync(handoff))throw Error('Task finished. Use status or start another task')
  if(phase==='finish'){
    validateFinish(s,v)
    if(v.result==='verified'){
      if(s.ways)(await import('./placeStreet.mjs')).checkEvidenceFile(s.evidence,s.evidenceHash)
      await checkEvidence(s,poses)
      const {buildKey}=await import('./placeBuild.mjs')
      if(s.verify.key!==await buildKey())throw Error('Build inputs changed. Run verify again')
    }
    if(s.preview&&!s.verify){
      const {stopPreview}=await import('./placeCapture.mjs')
      await stopPreview(dir)
    }
    let change
    if(v.change){
      if(!/^[\w.-]+$/.test(v.view)||!read(poses).some(p=>p.id===v.view))throw Error('Unknown view')
      const {addChange,makePhoto}=await import('../changelog.mjs')
      const photo=await makePhoto([s.startCapture,s.verify].map(c=>join(c.folder,v.view+'.png')))
      change=addChange(v.change,'changes',photo,s.spot?{at:[s.spot]}:{building:(s.ways??[s.way]).map(String)})
    }
    const dirty=!!git('status','--porcelain')
    const inputs=dirty?(await import('./placeBuild.mjs')).buildKey():undefined
    const row={dir,survey:s.survey,target:s.target,way:s.way,ways:s.ways,kind:s.kind,result:v.result,note:v.note,source:v.source,review:v.review,
      base:s.base,head:git('rev-parse','HEAD'),dirty,inputs,change,poses,
      before:s.startCapture?.folder,after:s.verify?.folder,sheet:s.verify?.sheet,checks:s.verify?.checks,tests:s.verify?.tests,
      elapsedMs:Date.now()-s.start,firstComparisonMs:s.firstComparisonMs,tokens:usageDelta(s.usage,s.usage&&usageSnapshot())}
    save(handoff,row)
    try{(await import('./placeDashboard.mjs')).recordBenchmark(s,row)}
    catch(e){console.warn('Benchmark unavailable:',e.message)}
    console.log({handoff,change,result:v.result,elapsedMs:row.elapsedMs,tokens:row.tokens})
    return
  }
  if(v.refs)s.refs=resolve(v.refs)
  if(s.audit&&phase!=='start')throw Error('Audit only. Start a new task before changing the scene')
  if(!s.audit)await runCapture(phase,s,v,dir,file,poses,start)
  save(file,s)
  mkdirSync(dirname(pointer),{recursive:true})
  save(pointer,dir)
  return dir
}

async function runCapture(phase,s,v,dir,file,poses,start){
  const {capture,buildKey}=await import('./placeCapture.mjs')
  if(phase==='start')s.pending??=buildKey()
  else delete s.verify
  s.attempts??={}
  s.attempts[phase]=(s.attempts[phase]??0)+1
  save(file,s)
  if(phase==='verify'){
    const log=join(dir,'checks-'+s.attempts.verify+'.log')
    const check=s.ways?(...args)=>{
      const fd=openSync(log,'a')
      try{execFileSync(process.execPath,args,{stdio:['ignore',fd,fd]})}
      catch(error){console.error('Check failed. See',log);throw error}
      finally{closeSync(fd)}
    }:node
    check('qa/gatePlan.mjs')
    check('qa/city.mjs','check')
    if(v.test){
      if(!v.test.every(p=>/^qa\/[\w.-]+\.spec\.ts$/.test(p)))throw Error('Pass a qa/*.spec.ts file with each --test')
      check('--test',...v.test)
    }
    if(s.ways)console.log('Checks passed:',log)
    const {early}=await import('./placeEarly.mjs')
    s.early=await early(s.ways??(s.way?[s.way]:[]),read(poses))
  }
  const result=await capture({dir,phase,way:s.way,ways:s.ways,reuse:phase==='start'?s.reuse:undefined,poses,refs:s.refs,viewIds:v.view})
  s.queueMs=(s.queueMs??0)+(result.waitMs??0)
  s.browserMs=(s.browserMs??0)+(result.browserMs??0)
  if(s.pending&&result.key!==s.pending)throw Error('Inputs changed before baseline capture. Start a fresh task')
  delete s.pending
  s[phase==='start'?'startCapture':phase]={...result,tests:v.test,elapsedMs:Date.now()-start}
  if(phase!=='start')s.firstComparisonMs??=Date.now()-s.start
  console.log({dir,phase,folder:result.folder,sheet:result.sheet,overview:result.overview,reusedViews:result.reusedViews,cacheHit:result.cacheHit,buildMs:result.buildMs,elapsedMs:Date.now()-start})
}

if(import.meta.main)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=e.status||1})
