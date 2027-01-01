import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {dispatch} from './placeQueue.mjs'

function fixture(t:import('node:test').TestContext){
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'place-jobs-')))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=(name:string,data:unknown)=>{
    const path=join(dir,name)
    writeFileSync(path,JSON.stringify(data))
    return path
  }
  const run=(root:string,...args:string[])=>dispatch(dir,root,args)
  return {dir,file,run}
}

test('survey differences become exclusive claims across workers and groups',t=>{
  const {run,file}=fixture(t)
  const survey=file('survey',{district:'east',differences:[3,3,4],items:[{way:5}]})
  assert.deepEqual(run('a','add',survey),{added:2,skipped:1})
  assert.equal(run('a','add',survey).added,0)
  assert.equal(run('a','next','--group','west').empty,true)
  const first=Number(run('a','next','--group','east','--prepare').prepare[1])
  assert.throws(()=>run('a','next','--prepare'),/Already claimed/)
  assert.equal(run('a','next').way,first)
  assert.notEqual(run('b','next').way,first)
  assert.equal(run('c','next').empty,true)
  assert.throws(()=>run('b','release',String(first)))
  assert.throws(()=>run('a','next','--role','template'))
  run('c','release',String(first),'--owner','a')
  assert.equal(run('c','next').way,first)
  assert.equal(run('b','status').active.length,2)
  assert.throws(()=>run('b','add',file('invalid',[7,0])))
  assert.equal(run('a','next').empty,true)
})

test('validated references pass through to reconstruction and only matching clean work closes',t=>{
  const {run,file,dir}=fixture(t)
  run('r','add',file('list',[-123]))
  run('r','next')
  const proof={way:-123,source:'archive',captured:'2016',rights:'local',side:'east',findings:'two floors'}
  const route=(data:unknown)=>run('r','ready','-123',file('evidence',data),'--role','template')
  assert.throws(()=>route({...proof,way:124}))
  assert.throws(()=>route({...proof,captured:'2016-31'}))
  const {refs}=route(proof)
  assert.equal(JSON.parse(readFileSync(join(refs,'research.refs.json'),'utf8'))[0].visible[0].way,-123)
  assert.equal(run('w','next','--role','custom').empty,true)
  assert.equal(run('w','next','--role','template').way,-123)
  assert.deepEqual(run('w','prepare','-123','--usage','--kind','height').prepare,
    ['reconstruct','-123','--kind','height','--usage','--refs',refs])
  file('task.json',{root:'w',way:-123,start:Date.now()})
  const row={dir,way:-123,result:'verified',dirty:false}
  for(const change of [{dirty:true},{way:12},{result:'pending'}]){
    file('handoff.json',{...row,...change})
    assert.throws(()=>run('w','done',dir))
  }
  file('handoff.json',row)
  run('w','done',dir)
  assert.equal(run('w','next','--role','template').empty,true)
  assert.equal(run('w','status').groups[0].closed,1)
  run('r','reopen','-123')
  assert.equal(run('r','next').way,-123)
  assert.throws(()=>run('w','reopen','-123'))
})
