import assert from 'node:assert/strict'
import {test} from 'node:test'
import {EventEmitter} from 'node:events'
import {mkdtempSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {bench,cacheable,recordPasses,stillPassing} from './passes.mjs'
import {nearest} from './affectedSpecs.mjs'
import {quietReport} from './quietReport.mjs'

const specs=['qa/riverBridges.spec.ts','qa/localization.spec.ts']
const graph=async()=>({'qa/riverBridges.spec.ts':{imports:[{path:'src/spillwaySkyline.ts'}]},'qa/localization.spec.ts':{imports:[]}})

test('a pass counts until something the spec depends on changes',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-passes-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const good=async(changed:string[],wanted=[...specs,bench])=>
    [...(await stillPassing(wanted,specs,'now',graph,{dir,diff:()=>changed})).good].sort()
  assert.deepEqual(await good([]),[],'nothing recorded yet')
  recordPasses('before',[specs[0]],{dir})
  recordPasses('before',[specs[1],bench],{dir})
  assert.equal(readdirSync(dir).length,1,'passes on one tree add up')
  assert.deepEqual(await good([]),[bench,specs[1],specs[0]].sort())
  assert.deepEqual(await good(['src/spillwaySkyline.ts']),[specs[1]])
  assert.deepEqual(await good(['data/city.json']),[],'an unknown input reruns everything')
  recordPasses('before',[specs[0]],{dir,failed:[specs[0]]})
  assert.deepEqual(await good([]),[bench,specs[1]].sort(),'a later failure takes the pass back')
  const gone=await stillPassing(specs,specs,'now',graph,{dir,diff:()=>{throw Error('bad object')}})
  assert.equal(gone.good.size,0,'a tree git no longer has proves nothing')
})

test('specs that read git history or ignored folders are never remembered',()=>{
  assert.ok(!cacheable('a',"execFileSync('git',['log'])"))
  assert.ok(!cacheable('a',"readFileSync('dist/x')"))
  assert.ok(cacheable('a',"readFileSync('data/city.json')"))
})

test('the quiet report names each failure once and tells which files passed',()=>{
  const tests=new EventEmitter(),lines:string[]=[]
  const report=quietReport(tests,(s:string)=>lines.push(s))
  tests.emit('test:pass',{file:'a',name:'fine'})
  tests.emit('test:pass',{file:'b',name:'fine too'})
  tests.emit('test:fail',{file:'b',name:'kid',line:3,details:{error:{failureType:'testCodeFailure',cause:Error('1 is not 2')}}})
  tests.emit('test:fail',{file:'b',name:'parent',line:2,details:{error:{failureType:'subtestsFailed'}}})
  tests.emit('test:fail',{file:'c',name:'c',details:{error:{failureType:'testCodeFailure',cause:'test failed'}}})
  tests.emit('test:stderr',{file:'c',message:'SyntaxError: crash while loading'})
  report.close()
  assert.deepEqual([[...report.ran],[...report.failed]],[['a','b'],['b','c']])
  const text=lines.join('\n')
  assert.match(text,/b:3 kid[^]*1 is not 2/)
  assert.doesNotMatch(text,/parent|fine/)
  assert.match(text,/crash while loading/)
  assert.match(lines.at(-1)!,/2 passed, 2 failed/)
})

test('the closest specs to an edit come first',async()=>{
  const all=['qa/far.spec.ts','qa/direct.spec.ts','qa/other.spec.ts','qa/street.spec.ts']
  const order=await nearest(all,['src/street.ts'],async()=>({
    'qa/far.spec.ts':{imports:[{path:'src/world.ts'}]},
    'src/world.ts':{imports:[{path:'src/street.ts'}]},
    'qa/direct.spec.ts':{imports:[{path:'src/street.ts'}]},
  }))
  assert.deepEqual(order,['qa/street.spec.ts','qa/direct.spec.ts','qa/far.spec.ts'])
})
