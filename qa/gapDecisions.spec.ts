import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {folder,format,loadDecisions,port} from './gapDecisions.mjs'

const place=(id:number,status='open')=>({id,name:'Місце '+id,p:[id,0],status,why:'причина'})
const base=(places:ReturnType<typeof place>[])=>({note:'',noise:'',kinds:[],places})

test('every batch keeps one place per line, so parallel edits merge',()=>{
  for(const name of readdirSync(folder))if(name!=='_kinds.json'){
    assert.match(name,/^[a-z0-9][a-z0-9-]*\.json$/)
    const text=readFileSync(join(folder,name),'utf8')
    assert.equal(text,format(JSON.parse(text).places),name+' is not formatted one place per line')
  }
})

test('a repeated place or a returned single file stops the reading',t=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-gaps-'))
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  writeFileSync(join(dir,'_kinds.json'),'{"note":"","noise":"","kinds":[]}')
  writeFileSync(join(dir,'one.json'),format([place(1)]))
  assert.equal(loadDecisions(dir).places.length,1)
  writeFileSync(join(dir,'two.json'),format([place(1)]))
  assert.throws(()=>loadDecisions(dir),/both one\.json and two\.json/)
  assert.throws(()=>loadDecisions(dir,join(dir,'one.json')),/port REBASE_HEAD/)
})

test('an older branch moves only its own edits',()=>{
  const before=base([place(1),place(2),place(3)])
  const after=base([place(9),place(1,'drawn'),place(2,'drawn')])
  const current=new Map([['west',[place(1),place(3)]],['east',[place(2,'skip'),place(4)]]])
  const {files,problems}=port(before,after,current,'mine')
  assert.deepEqual(files.get('west'),[place(1,'drawn')],'1 updated in place, 3 deleted')
  assert.deepEqual(files.get('mine'),[place(9)])
  assert.equal(files.has('east'),false)
  assert.match(problems.join(),/place 2 changed on both sides/)
})
