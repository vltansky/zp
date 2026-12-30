import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {mergeJsonFiles,mergeJsonValues} from './mergeJson.mjs'

test('merges concurrent JSON object additions and string array edits cleanly',()=>{
  const base={modules:['a','b'],scripts:{one:{},two:{}}}
  const ours={modules:['a','b','c'],scripts:{one:{},two:{},three:{}}}
  const theirs={modules:['a','b','d'],scripts:{one:{},two:{smoke:true},four:{}}}
  const res=mergeJsonValues(base,ours,theirs)
  assert.equal(res.ok,true)
  assert.deepEqual(res.value,{
    modules:['a','b','c','d'],
    scripts:{one:{},two:{smoke:true},three:{},four:{}},
  })
})

test('detects true same-key conflicts and delegates file merge to git merge-file',t=>{
  const base={scripts:{a:'1'}}
  const ours={scripts:{a:'2'}}
  const theirs={scripts:{a:'3'}}
  assert.equal(mergeJsonValues(base,ours,theirs).ok,false)

  const dir=mkdtempSync(join(tmpdir(),'zp-merge-json-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const b=join(dir,'base.json'),o=join(dir,'ours.json'),th=join(dir,'theirs.json')
  writeFileSync(b,'{\n "scripts": {\n  "a": "1"\n }\n}\n')
  writeFileSync(o,'{\n "scripts": {\n  "a": "1",\n  "b": "2"\n }\n}\n')
  writeFileSync(th,'{\n "scripts": {\n  "a": "1",\n  "c": "3"\n }\n}\n')
  assert.equal(mergeJsonFiles(b,o,th),0)
  assert.deepEqual(JSON.parse(readFileSync(o,'utf8')),{scripts:{a:'1',b:'2',c:'3'}})
})
