import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,realpathSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import test from 'node:test'
import type {TestContext} from 'node:test'
import {footprint,recordFacts,runPipeline} from './placePipeline.mjs'

function fixture(t:TestContext){
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'place-pipeline-')))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const write=(name:string,value:unknown)=>writeFileSync(join(dir,name),JSON.stringify(value))
  const read=(name:string)=>JSON.parse(readFileSync(join(dir,name),'utf8'))
  const s={root:process.cwd(),target:'12',way:12,kind:'height',startCapture:{sheet:'before.jpg'}}
  write('task.json',s)
  write('poses.json',[{id:'a',x:2,z:3}])
  return {dir,write,read,s}
}

test('footprint projects onto a rotated building, keeping original edge numbers',()=>{
  const box=footprint([[0,0],[6,8],[2,11],[-4,3]])
  assert.deepEqual(box.spansM,[10,5])
  assert.equal(box.axisDegreesFromXToZ,53.13)
  assert.deepEqual(box.longestEdges[0],{edge:0,metres:10})
})

test('reconstruction preserves source material and reopens a resumed task without recapturing',async t=>{
  const {dir,write,read}=fixture(t)
  mkdirSync(join(dir,'survey'))
  write('survey/inspect.json',{way:12,outline:[[0,0],[2,0],[2,4],[0,4]],tests:['qa/place.spec.ts:3'],
    local:[{local:'a.jpg',captured:'2016',side:'street',findings:'brick',occluded:'trees'}],references:[],photos:[],observations:[],
    unknown:[],conflicts:[],unreadable:[],discrepancies:[]})
  const calls:string[][]=[]
  const run=(args:string[])=>{calls.push(args);return dir}
  await runPipeline('reconstruct',['12','--kind','height','--usage'],run)
  write('observations.json',{existing:true})
  await runPipeline('reconstruct',['--dir',dir],run)
  assert.deepEqual(calls,[['start','12','--kind','height','--usage']])
  const data=read('brief.json')
  assert.deepEqual(data.tests,['qa/place.spec.ts'])
  assert.equal(data.route,'generate levels')
  assert.deepEqual(data.sources[0],{local:'a.jpg',captured:'2016',side:'street',findings:'brick',occluded:'trees'})
  assert.equal(data.cameras[0].id,'a')
  assert.equal(read('observations.json').existing,true)
  write('survey/inspect.json',{...read('survey/inspect.json'),code:['src/places/scenery/example.ts:8']})
  await runPipeline('reconstruct',['-12','--audit'],run)
  assert.equal(read('brief.json').route,'inspect existing module')
  assert.deepEqual(calls[1],['start','-12','--audit'])
})

test('completion waits for actual review, verifies once and rejects stale comparisons',async t=>{
  const {dir,write,s}=fixture(t)
  const calls:string[][]=[]
  const run=(args:string[])=>{
    calls.push(args)
    if(args[0]==='verify'){
      write('after.jpg','comparison')
      write('task.json',{...s,verify:{folder:dir,sheet:join(dir,'after.jpg'),tests:['qa/placeRegistry.spec.ts']}})
    }
  }
  const complete=(...args:string[])=>runPipeline('complete',['--dir',dir,...args],run)
  const review=['--source','photo','--review','checked','--note','height']
  await assert.rejects(complete(...review),/without --review/)
  await assert.rejects(complete('--test','../bad.spec.ts'),/existing/)
  await complete()
  assert.deepEqual(calls,[['verify','--dir',dir,'--test=qa/placeRegistry.spec.ts']])
  await complete(...review)
  assert.deepEqual(calls[1],['finish','--dir',dir,'--result=verified','--note=height','--source=photo','--review=checked'])
  write('after.jpg','edited')
  await assert.rejects(complete(...review),/inputs changed/)
  assert.equal(calls.length,2)
})

test('audit can only close without verification, and a failed verification never finishes',async t=>{
  const {dir,write,s}=fixture(t)
  const fail=()=>{throw Error('verification stopped')}
  await assert.rejects(runPipeline('complete',['--dir',dir],fail),/verification stopped/)
  write('task.json',{...s,audit:true})
  await assert.rejects(runPipeline('complete',['--dir',dir],fail),/baseline/)
  await runPipeline('complete',['--dir',dir,'--result','unresolved','--note','hidden'],(args:string[])=>{
    assert.deepEqual(args,['finish','--dir',dir,'--result=unresolved','--note=hidden'])
  })
})

test('evidence retries accept identical batches only for the correct target',t=>{
  const {dir,read,write}=fixture(t)
  const path='qa/seen/africana.json'
  const facts=JSON.parse(readFileSync(path,'utf8'))
  const way=facts.items[0].way
  recordFacts(path,way)
  assert.throws(()=>recordFacts(path,way+1),/this building/)
  write('new.json',{...facts,source:'another photograph'})
  assert.throws(()=>recordFacts(join(dir,'new.json'),way),/already exists/)
  assert.notEqual(read('new.json').source,JSON.parse(readFileSync(path,'utf8')).source)
})
