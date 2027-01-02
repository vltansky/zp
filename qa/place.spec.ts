import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdirSync,mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {usageDelta,usageSnapshot} from './placeUsage.mjs'
import {checkEvidence,summarize,validateFinish} from './place.mjs'

test('only the current session contributes, including across repeated token reports',t=>{
  const home=mkdtempSync(join(tmpdir(),'place-counter-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const id='018cc251-f400-7000-8000-000000000001'
  const date=new Date(parseInt(id.replaceAll('-','').slice(0,12),16))
  const dir=join(home,'sessions',String(date.getFullYear()),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0'))
  mkdirSync(dir,{recursive:true})
  const event=(input_tokens:number,cached_input_tokens:number,output_tokens:number)=>JSON.stringify({timestamp:'time',type:'event_msg',
    payload:{type:'token_count',info:{total_token_usage:{input_tokens,cached_input_tokens,output_tokens}}}})
  const file=join(dir,'rollout-example-'+id+'.jsonl')
  writeFileSync(file,event(600,500,20))
  const a=usageSnapshot(id,home)
  writeFileSync(file,[event(600,500,20),event(910,800,25),event(910,800,25),'{"timestamp":'].join('\n'))
  const b=usageSnapshot(id,home)
  assert.deepEqual(usageDelta(a,b),{cached:300,uncached:10,output:5})
  assert.equal(usageDelta(b,a),null)
  assert.equal(usageSnapshot(id.replace(/1$/,'2'),home),null)
  assert.equal(usageDelta(a,{...b,session:'another'}),null)
  assert.equal(usageDelta(null,b),null)
})

test('a preview and unsupported claims cannot be published as a verified task',()=>{
  const v={result:'verified',note:'height',source:'photo',review:'checked'}
  assert.throws(()=>validateFinish({preview:{}},v))
  assert.throws(()=>validateFinish({verify:{}},{...v,review:''}))
  assert.throws(()=>validateFinish({verify:{}},{...v,change:'new'}))
  assert.throws(()=>validateFinish({},{result:'unchanged',note:'same',change:'new',view:'h1'}))
  validateFinish({verify:{}},v)
})

test('batch separates outcomes and measures only available token counts',()=>{
  const item={kind:'height',elapsedMs:100,result:'verified',tokens:{cached:80,uncached:20,output:10}}
  const group=summarize([item,{...item,tokens:null},{...item,result:'unresolved'}])
  assert.deepEqual(group['height/verified'],{tasks:2,elapsedMs:200,metered:1,cached:80,uncached:20,output:10})
  assert.equal(group['height/unresolved'].tasks,1)
})

test('audit handoff is local, single-use and counted once even with duplicate paths',t=>{
  const dir=mkdtempSync(join(tmpdir(),'place-handoff-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  writeFileSync(join(dir,'task.json'),JSON.stringify({root:process.cwd(),start:Date.now(),audit:true,kind:'custom',target:'12'}))
  const run=(...args:string[])=>execFileSync(process.execPath,['qa/place.mjs',...args],{encoding:'utf8',stdio:'pipe',env:{...process.env,ZP_PLACE_BENCH_DIR:join(dir,'bench')}})
  assert.throws(()=>run('verify','--dir',dir),/Audit only/)
  const finish=['finish','--dir',dir,'--result','unresolved','--note','trees']
  run(...finish)
  assert.throws(()=>run(...finish),/Task finished/)
  const row=JSON.parse(readFileSync(join(dir,'handoff.json'),'utf8'))
  assert.equal(row.tokens,null)
  assert.equal(JSON.parse(run('batch',dir,dir)).tasks.length,1)
})

test('only unmodified game frames may be used in the changelog',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'place-frames-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const {fileHash}=await import('./placeBuild.mjs')
  const poses=join(dir,'poses.json'),views=[{id:'view'}]
  writeFileSync(poses,JSON.stringify(views))
  const capture=(key:string)=>{
    const folder=join(dir,key)
    mkdirSync(folder)
    const image=join(folder,'view.png')
    writeFileSync(image,key)
    const rows=[{id:'view',sha256:fileHash(image)}]
    writeFileSync(join(folder,'results.json'),JSON.stringify({key,views,rows}))
    return {folder,key}
  }
  const task={startCapture:capture('start'),verify:capture('verify')}
  await checkEvidence(task,poses)
  writeFileSync(join(task.verify.folder,'view.png'),'another image')
  await assert.rejects(checkEvidence(task,poses),/Frame changed/)
  writeFileSync(poses,'[]')
  await assert.rejects(checkEvidence(task,poses),/Camera list changed/)
})
