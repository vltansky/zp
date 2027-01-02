import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test,type TestContext} from 'node:test'
import {recordBenchmark} from './placeDashboard.mjs'

function fixture(t:TestContext){
  const home=mkdtempSync(join(tmpdir(),'place-bench-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const path=join(home,'metrics')
  const env={...process.env,ZP_PLACE_BENCH_DIR:path}
  const run=(...args:string[])=>JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',
    "import {dashboard} from './qa/placeDashboard.mjs'; dashboard(process.argv.slice(1))",'--','--json',...args],
    {env,encoding:'utf8',stdio:'pipe'}))
  function task(name:string,start:number,way:number|null,extra={},overrides={}){
    const dir=join(home,name)
    mkdirSync(dir)
    const s={start,way,kind:'height',verify:{waitMs:700},...extra}
    const row={dir,way,kind:'height',elapsedMs:3600000,result:'verified',note:'private',...overrides}
    writeFileSync(join(dir,'task.json'),JSON.stringify(s))
    writeFileSync(join(dir,'handoff.json'),JSON.stringify(row))
    return {dir,s,row}
  }
  return {run,task,path}
}

test('parallel tasks use active time and distinct verified ways. Missing counters stay unknown',t=>{
  const {run,task,path}=fixture(t)
  assert.equal(run().overall.buildingsPerHour,null)
  const a=task('a',0,1,{attempts:{start:2,preview:3,verify:1},queueMs:2000},
    {tokens:{uncached:25,cached:50,output:5,private:1}})
  const b=task('b',1800000,2)
  const c=task('c',1800000,1)
  const d=task('d',7200000,null)
  const e=task('e',7200000,3,{kind:'custom'},{kind:'custom',result:'unresolved'})
  const result=run(c.dir,d.dir,b.dir,a.dir,e.dir,a.dir)
  const m=result.overall
  assert.equal(m.tasks,5)
  assert.equal(m.activeMs,9000000)
  assert.equal(m.verified,4)
  assert.equal(m.buildings,2)
  assert.equal(m.buildingsPerHour,.8)
  assert.equal(m.meanQueueMs,960)
  assert.equal(m.meanRetries,3)
  assert.equal(m.retrySamples,1)
  assert.equal(m.metered,1)
  assert.equal(m.meanTokens,80)
  assert.deepEqual(m.tokens,{uncached:25,cached:50,output:5})
  assert.deepEqual(result.byKind.slice(0,2).map((r:{period:string})=>r.period),['Legacy','Current'])
  assert.equal(result.byKind.find((r:{key:string})=>r.key==='custom / unresolved').tokens.output,null)
  assert.deepEqual(run(),result)
  const comparison=run('--split','1970-01-01T00:30:00Z')
  assert.equal(comparison.byKind[0].period,'Before')
  assert.equal(comparison.byKind[0].tasks,1)
  assert.equal(comparison.byKind[1].period,'After')
  assert.equal(comparison.byKind[1].tasks,4)
  assert.equal(comparison.byKind[1].changePct.time,0)
  assert.equal(comparison.byKind[1].changePct.tokens,null)
  assert.equal(comparison.byKind[1].changePct.rate,0)
  assert.throws(()=>run('--split','bad-date'))
  for(const name of readdirSync(path))assert.doesNotMatch(readFileSync(join(path,name),'utf8'),/private|place-bench-/)
})

test('finishing a task refreshes HTML and JSON, and reimport is idempotent',t=>{
  const {run,task,path}=fixture(t)
  const {s,row,dir}=task('alpha',1000,101,{attempts:{start:1,verify:1}})
  const previous=process.env.ZP_PLACE_BENCH_DIR
  try{
    process.env.ZP_PLACE_BENCH_DIR=path
    recordBenchmark(s,row)
  }finally{
    if(previous===undefined)delete process.env.ZP_PLACE_BENCH_DIR
    else process.env.ZP_PLACE_BENCH_DIR=previous
  }
  const saved=JSON.parse(readFileSync(join(path,'dashboard.json'),'utf8'))
  assert.equal(saved.overall.buildings,1)
  assert.equal(saved.overall.meanRetries,0)
  assert.match(readFileSync(join(path,'dashboard.html'),'utf8'),/Verified buildings<strong>1/)
  assert.deepEqual(run(dir),saved)
  const bad=task('beta',0,202,{},{result:'<script>'})
  assert.throws(()=>run(bad.dir))
  assert.deepEqual(run(),saved)
})

test('matched outcome deltas use metered samples and retain negative building identifiers',t=>{
  const {run,task,path}=fixture(t)
  const old=task('before',0,-123,{queueMs:0},{tokens:{cached:60,uncached:30,output:10}})
  const current=task('after',7200000,-124,{attempts:{start:1},queueMs:250,browserMs:420},
    {tokens:{cached:20,uncached:10,output:10},elapsedMs:1800000})
  const result=run(old.dir,current.dir)
  assert.equal(result.overall.buildings,2)
  const match=result.byKind.find((r:{key:string,period:string})=>r.key==='height / verified'&&r.period==='Current')
  assert.equal(match.meanBrowserMs,420)
  assert.deepEqual(match.changePct,{time:-50,wait:null,tokens:-60,uncached:-2000/30,rate:100})
  const html=readFileSync(join(path,'dashboard.html'),'utf8')
  assert.match(html,/-60%/)
  assert.match(html,/\+100%/)
})

test('a street counts each verified building once across overlapping jobs',t=>{
  const {run,task}=fixture(t)
  const ways=[10,20,30]
  const a=task('street',0,10,{ways},{ways})
  const b=task('individual',0,20)
  const report=run(a.dir,b.dir)
  assert.equal(report.overall.buildings,3)
  assert.equal(report.overall.buildingsPerHour,3)
  const bad=task('mismatch',1,10,{ways},{ways:[10,20]})
  assert.throws(()=>run(bad.dir))
})
