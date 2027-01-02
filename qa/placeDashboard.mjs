// Private, checkout-wide history. Keep only numbers and fixed categories.
// One immutable record per task avoids losing parallel finishes to read/modify/write.
import {execFileSync} from 'node:child_process'
import {createHash,randomUUID} from 'node:crypto'
import {lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,renameSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'

const hash=value=>createHash('sha256').update(value).digest('hex')
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const count=n=>Number.isSafeInteger(n)&&n>=0
const phases=['start','preview','verify']
const counters=['uncached','cached','output']

function directory(){
  const repo=execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{encoding:'utf8'}).trim()
  const path=resolve(process.env.ZP_PLACE_BENCH_DIR||join(tmpdir(),'zp-bench-'+hash(repo).slice(0,16)))
  mkdirSync(path,{recursive:true,mode:0o700})
  const info=lstatSync(path)
  if(!info.isDirectory()||process.getuid&&(info.uid!==process.getuid()||(info.mode&0o077)))
    throw Error('Use a private benchmark directory owned by you (mode 700)')
  return path
}

function sample(s,row){
  const {start,kind,way}=s,{elapsedMs,result,tokens}=row
  if(!count(start)||!count(elapsedMs)||start+elapsedMs>8640000000000000||
    !['height','storefront','custom'].includes(kind)||!['verified','unchanged','unresolved'].includes(result)||
    row.kind!==kind||row.way!==way||row.target!==s.target||result==='verified'&&!s.verify)
    throw Error('Invalid or mismatched place handoff')
  if(s.ways&&(!Array.isArray(s.ways)||s.ways[0]!==way||s.ways.length>20||!s.ways.every(Number.isSafeInteger)||
    JSON.stringify(s.ways)!==JSON.stringify(row.ways)))throw Error('Invalid street handoff')
  const attempts=s.attempts
  const retries=attempts&&phases.every(p=>count(attempts[p]??0))?
    phases.reduce((n,p)=>n+Math.max(0,(attempts[p]??0)-1),0):null
  // Older tasks only retain the last successful capture for each phase.
  const waits=[s.startCapture,s.preview,s.verify].filter(Boolean).map(c=>c.waitMs)
  const queueMs=count(s.queueMs)?s.queueMs:waits.length&&waits.every(count)?waits.reduce((a,b)=>a+b,0):null
  return {start,elapsedMs,ways:s.ways,legacy:!attempts&&!s.audit,kind:s.audit?'audit':kind,result,way:Number.isSafeInteger(way)&&way!==0?way:null,retries,queueMs,browserMs:count(s.browserMs)?s.browserMs:null,
    tokens:counters.every(k=>count(tokens?.[k]))?Object.fromEntries(counters.map(k=>[k,tokens[k]])):null}
}

function metrics(rows){
  let end=0,activeMs=0
  const ways=new Set()
  for(const r of rows){
    const next=r.start+r.elapsedMs
    activeMs+=Math.max(0,next-Math.max(end,r.start))
    end=Math.max(end,next)
    if(r.result==='verified'&&r.way!==null)for(const way of r.ways??[r.way])ways.add(way)
  }
  const mean=a=>a.length?a.reduce((n,v)=>n+v,0)/a.length:null
  const metered=rows.filter(r=>r.tokens),measured=field=>rows.map(r=>r[field]).filter(count)
  return {tasks:rows.length,verified:rows.filter(r=>r.result==='verified').length,buildings:ways.size,
    activeMs,buildingsPerHour:activeMs?ways.size*3600000/activeMs:null,
    meanElapsedMs:mean(measured('elapsedMs')),meanQueueMs:mean(measured('queueMs')),waitSamples:measured('queueMs').length,
    meanBrowserMs:mean(measured('browserMs')),meanRetries:mean(measured('retries')),retrySamples:measured('retries').length,metered:metered.length,
    meanTokens:mean(metered.map(r=>r.tokens.uncached+r.tokens.cached+r.tokens.output)),
    tokens:Object.fromEntries(counters.map(k=>[k,mean(metered.map(r=>r.tokens[k]))]))}
}

function report(rows,split){
  rows.sort((a,b)=>a.start-b.start)
  const compare=rows.some(r=>r.legacy)&&rows.some(r=>!r.legacy&&r.kind!=='audit')
  const groups=new Map()
  for(const r of rows){
    const period=split!=null?(r.start<split?'Before':'After'):compare?(r.legacy?'Legacy':'Current'):'All'
    for(const key of ['All',r.kind,r.kind+' / '+r.result]){
      if(!groups.has(key))groups.set(key,{})
      const group=groups.get(key)
      group[period]??=[]
      group[period].push(r)
    }
  }
  const byKind=[]
  for(const key of [...groups.keys()].sort()){
    let baseline
    for(const period of ['All','Legacy','Current','Before','After']){
      const list=groups.get(key)[period]
      if(!list)continue
      const row={key,period,...metrics(list)}
      if(baseline){
        const change=k=>baseline[k]>0&&row[k]!=null?(row[k]-baseline[k])*100/baseline[k]:null
        row.changePct={time:change('meanElapsedMs'),wait:change('meanQueueMs'),tokens:change('meanTokens'),
          uncached:baseline.tokens.uncached>0&&row.tokens.uncached!=null?
            (row.tokens.uncached-baseline.tokens.uncached)*100/baseline.tokens.uncached:null,rate:change('buildingsPerHour')}
      }
      byKind.push(row)
      baseline=row
    }
  }
  return {compare:compare&&split==null,split:split==null?null:new Date(split).toISOString(),overall:metrics(rows),byKind}
}

const fmt=n=>n==null?'—':n.toLocaleString('en-US',{maximumFractionDigits:2})
const seconds=n=>n==null?'—':fmt(n/1000)
function html({overall:g,byKind,split,compare}){
  const cards=[['Finished tasks',g.tasks],['Verified buildings',g.buildings],['Buildings / active h',fmt(g.buildingsPerHour)],
    ['Mean task time',g.tasks?seconds(g.meanElapsedMs)+' s':'—'],['Metered tasks',g.metered+' / '+g.tasks]]
  const delta=n=>n==null?'':' <small>'+(n>0?'+':'')+fmt(n)+'%</small>'
  const labels=['Work / outcome','Period','Tasks','Verified','Buildings / h','Time (s)','Wait (s)','Browser (s)','Retries','Metered','Total tokens','Uncached','Cached','Output']
  const rows=byKind.map(r=>{
    const cells=[r.key,r.period,r.tasks,r.verified,fmt(r.buildingsPerHour)+delta(r.changePct?.rate),
      seconds(r.meanElapsedMs)+delta(r.changePct?.time),
      seconds(r.meanQueueMs)+delta(r.changePct?.wait),seconds(r.meanBrowserMs),fmt(r.meanRetries),r.metered,fmt(r.meanTokens)+delta(r.changePct?.tokens),...counters.map(k=>fmt(r.tokens[k])+delta(r.changePct?.[k]))]
    return '<tr>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
  })
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>ZP · Place benchmarks</title><style>
body{font:15px/1.5 system-ui;background:#f2f5f3;color:#142e31;margin:4vw;font-variant-numeric:tabular-nums}
h1{font-size:clamp(26px,4vw,44px);letter-spacing:-.04em;margin:.15em 0}
p{max-width:90ch;color:#405958}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px;margin:28px 0}
article{padding:18px;background:#124a47;color:#dcf7ec;border-radius:12px}strong{display:block;font-size:26px;color:white}
div{overflow:auto;border-radius:12px}table{background:white;border-collapse:collapse;width:100%;white-space:nowrap;font-size:14px}
small{display:block;color:#15645d}td,th{padding:11px;text-align:right;border-bottom:1px solid #dde7e4}th,td:first-child{text-align:left;background:#e0ebe7}
td:first-child,th:first-child{position:sticky;left:0;font-weight:600}tr:hover td{background:#d2f6e6}
</style><main><b>ZP / RECONSTRUCTION</b><h1>Place benchmarks</h1>
<p>${split?'Tasks grouped by start time before and from '+split:compare?'Legacy and current capture tracking':'All recorded tasks'} · Updated ${new Date().toISOString()}</p>
<section>${cards.map(([label,n])=>'<article>'+label+'<strong>'+n+'</strong></article>').join('')}</section>
<div><table><thead><tr>${labels.map(l=>'<th>'+l+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p>Each group counts unique verified building IDs per active hour. Overlapping task intervals count once. Idle gaps and work outside the task are excluded. Verified counts tasks, including spots.</p>
<p>Time, browser wait and repeated phase attempts are averages per measured task. Earlier handoffs only retain the last successful wait per phase. Token averages include metered tasks only. Percentages compare each group to its earlier cohort. A dash means unavailable. Compare matching work and outcomes.</p></main></html>`
}

function publish(file,text){
  const staging=file+'.'+randomUUID()
  writeFileSync(staging,text,{flag:'wx',mode:0o600})
  renameSync(staging,file)
}

function store(path,dir,s,row){
  const data=sample(s,row)
  const name=hash(JSON.stringify([row.dir??realpathSync(dir),data.start]))
  publish(join(path,name+'.json'),JSON.stringify(data))
}

function refresh(path,split){
  const list=()=>readdirSync(path).filter(name=>/^[a-f0-9]{64}\.json$/.test(name)).sort()
  const prefix=split==null?'dashboard':'comparison'
  const page=join(path,prefix+'.html'),json=join(path,prefix+'.json')
  // A slower parallel renderer can finish last. If new records arrived, include them.
  let files,summary
  do{
    files=list()
    summary=report(files.map(name=>read(join(path,name))),split)
    publish(page,html(summary))
    publish(json,JSON.stringify(summary,null,2))
  }while(list().length!==files.length)
  return {page,json,summary}
}

export function recordBenchmark(s,row){
  try{
    const path=directory()
    store(path,row.dir,s,row)
    refresh(path)
  }catch(e){console.warn('Benchmark unavailable. Retry with pnpm place dashboard <task-dir>.',e.message)}
}

export function dashboard(args){
  const {values,positionals}=parseArgs({args,allowPositionals:true,options:{split:{type:'string'},json:{type:'boolean'}}})
  const split=values.split==null?null:Date.parse(values.split)
  if(Number.isNaN(split))throw Error('Supply an ISO date for --split')
  const path=directory()
  for(const dir of positionals)store(path,dir,read(join(dir,'task.json')),read(join(dir,'handoff.json')))
  if(split!=null&&positionals.length)refresh(path)
  const {page,json,summary}=refresh(path,split)
  console.log(values.json?JSON.stringify(summary):[page,json,summary.overall.tasks+' tasks'].join('\n'))
}
