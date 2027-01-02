import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {groupWays} from './placeGrouping.mjs'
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

test('hybrid grouping keeps evidence first, westernmost plus nearest seven, and unknown ways',t=>{
  const {dir,file}=fixture(t)
  mkdirSync(join(dir,'qa/seen'),{recursive:true})
  mkdirSync(join(dir,'data'))
  const points=[10,2,5,4,1,7,9,8,6,3,50,40]
  file('data/city.json',{buildings:points.map((id,i)=>({id,p:[[i,i===1?200:0]]}))})
  file('qa/seen/z.json',{items:[{way:50},{way:40}]})
  file('qa/seen/a.json',{items:[{way:40}]})
  const selected=[-500,...points.toReversed(),10,0x12345]
  const groups=groupWays(selected,dir)
  assert.deepEqual(groups,[[40,50],[10,5,4,1,7,9,8,6],[2,3],[-500,0x12345]])
  assert.deepEqual(new Set(groups.flat()),new Set(selected))
  assert.deepEqual(groupWays([],dir),[])
  assert.throws(()=>groupWays([0],dir))
})

test('queue passes the prepared survey plus independent research to reconstruction',t=>{
  const {dir,file,run}=fixture(t)
  file('inspect.json',{items:[{way:123}]})
  assert.throws(()=>run('r','add',file('bad',[123,456]),'--survey',dir),/cover/)
  assert.equal(run('r','next').empty,true)
  run('r','add',file('list',[123]),'--survey',dir,'--group','west')
  const base=['reconstruct','123','--kind','custom','--survey',dir,'--refresh-on-miss']
  assert.deepEqual(run('r','next','--prepare','--group','west').prepare,base)
  assert.deepEqual(run('r','prepare','123','--audit').prepare,['reconstruct','123','--kind','custom','--audit','--survey',dir,'--refresh-on-miss'])
  const proof={way:123,source:'archive',captured:'2016',rights:'local',side:'east',findings:'two floors'}
  const {refs}=run('r','ready','123',file('evidence',proof),'--role','custom')
  assert.equal(run('w','next','--role','custom','--group','east').empty,true)
  run('w','next','--role','custom','--group','west')
  assert.deepEqual(run('w','prepare','123').prepare,[...base,'--research',refs])
})

test('queue upgrades old databases without resetting active claims and preserves group order',t=>{
  const {dir,file,run}=fixture(t)
  const db=new DatabaseSync(join(dir,'work.sqlite'))
  db.exec(`CREATE TABLE jobs(way INTEGER PRIMARY KEY,batch TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'research',
    owner TEXT UNIQUE,refs TEXT,handoff TEXT,added INTEGER NOT NULL);
    INSERT INTO jobs(way,batch,owner,added) VALUES(11,'old','worker',1)`)
  db.close()
  assert.equal(run('worker','next','--group','old').way,11)
  run('r','add',file('ids',[-41,-43,-42]),'--group','new')
  assert.deepEqual(['a','b','c'].map(w=>run(w,'next','--group','new').way),[-41,-43,-42])
})

test('queue metadata resolves through a symlinked temporary directory',t=>{
  const {dir}=fixture(t)
  const tmp=join(dir,'actual'),link=join(dir,'link')
  mkdirSync(tmp)
  symlinkSync(tmp,link,'dir')
  const home=execFileSync(process.execPath,['--input-type=module','-e',
    "import {home} from './qa/placeQueue.mjs';console.log(home())"],
    {encoding:'utf8',env:{...process.env,TMPDIR:link,TEMP:link,TMP:link}}).trim()
  assert.equal(home,realpathSync(home))
  assert.ok(home.startsWith(tmp))
})
