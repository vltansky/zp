import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {districtOf} from '../src/neighbourhood.ts'
import {survey} from './reconstruction.ts'
import {Queue} from './campaign.ts'
import type {Building} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const block:Building={id:11,type:'apartments',levels:5,p:[[0,0],[0,-20],[20,-20],[20,0]]}
const other:Building={...block,p:[[600,3],[600,9],[610,9],[610,3]]}
const home:Building={...block,id:138150860,levels:3}
const records=survey([block,other,home])

test('split footprints retain distinct stable identities and never inherit another shell’s references',()=>{
  assert.equal(new Set(records.map(r=>r.key)).size,3)
  assert.deepEqual(records,survey([home,other,block]))
  assert.equal(records[0].id,home.id)
  assert.equal(records[0].family,'home')
  assert.equal(districtOf(-1,-128),'pravdy')
  assert.equal(districtOf(69,-478),'poliak')
  assert.ok(records[0].evidence.some(e=>e.kind==='remembered'))
  assert.ok(records.every(r=>r.evidence.some(e=>e.kind==='mapped')))
})

test('a claim reserves budget, expired work cannot overwrite a newer assignment',()=>{
  const q=new Queue(new DatabaseSync(':memory:'))
  q.sync(records)
  const a=q.claim('artist',10,15,1000,100)!
  assert.equal(a.key,records[0].key)
  assert.equal(q.claim('artist2',6,15,1001,100),undefined)
  const b=q.claim('artist2',6,15,1200,100)!
  assert.equal(b.key,a.key)
  assert.throws(()=>q.submit(a.ticket,8,'old',1201))
  q.submit(b.ticket,5,'matched pair',1202)
  assert.throws(()=>q.review(b.ticket,'artist2',true,'self'))
  q.review(b.ticket,'reviewer',false,'fix threshold')
  const c=q.claim('artist3',10,15,1250,100)!
  assert.equal(c.key,b.key)
  q.submit(c.ticket,9,'corrected pair',1260)
  q.review(c.ticket,'reviewer',true,'verified')
  q.sync(records)
  assert.equal(q.claim('artist4',2,15,1290,100),undefined)
  assert.notEqual(q.claim('artist4',1,15,1290,100)?.key,b.key)
  assert.equal(q.status(1290).spent,14)
})

test('the first successful reservation pins the ceiling across queue instances and records actual overruns',()=>{
  const db=new DatabaseSync(':memory:')
  const q=new Queue(db)
  q.sync(records)
  assert.equal(q.claim('a',10,9,1000),undefined)
  const job=q.claim('a',10,15,1000)!
  const worker=new Queue(db)
  assert.throws(()=>worker.claim('b',6,50,1001),/budget/i)
  assert.equal(worker.status(1001).budget,15)
  worker.submit(job.ticket,17,'actual log',1002)
  const status=q.status(1003)
  assert.equal(status.spent,17)
  assert.equal(status.overrun,7)
  assert.equal(status.overBudget,2)
  assert.equal(q.claim('b',1,15,1004),undefined)
  db.close()
})

test('a changed or removed record cannot be reviewed as current, without losing the work ledger',()=>{
  const q=new Queue(new DatabaseSync(':memory:'))
  const [first]=records
  q.sync([first])
  const a=q.claim('a',10,40,1000,100)!
  q.sync([{...first,score:first.score+1}])
  assert.throws(()=>q.submit(a.ticket,4,'superseded',1001))
  assert.equal(q.claim('b',10,40,1002),undefined)
  q.reconcile(a.ticket,4,'superseded work',1003)
  const b=q.claim('b',10,40,1004)!
  assert.throws(()=>q.reconcile(b.ticket,0,'still working',1005))
  q.submit(b.ticket,7,'pair',1006)
  assert.equal(q.pending()[0].ticket,b.ticket)
  q.sync([])
  assert.deepEqual(q.pending(),[])
  assert.throws(()=>q.review(b.ticket,'reviewer',true,'removed'))
  assert.equal(q.status(1007).spent,11)
  q.sync([first])
  const c=q.claim('c',10,40,1008)!
  q.submit(c.ticket,8,'pair',1009)
  q.review(c.ticket,'reviewer',true,'checked')
  assert.equal(q.status(1010).current.accepted,1)
  q.sync([{...first,score:first.score+2}])
  assert.equal(q.status(1011).current.queued,1)
  assert.equal(q.status(1011).current.accepted,0)
  assert.equal(q.status(1011).spent,19)
  q.db.close()
})

test('expiry releases ownership and reports unreconciled allocations until a single manual settlement',()=>{
  const q=new Queue(new DatabaseSync(':memory:'))
  q.sync(records)
  const a=q.claim('a',10,15,1000,10)!
  assert.equal(q.status(1010).unreported,10)
  const b=q.claim('b',8,15,1010,100)!
  assert.equal(b.key,a.key)
  q.reconcile(a.ticket,9,'usage report',1011)
  assert.throws(()=>q.reconcile(a.ticket,0,'duplicate',1012))
  assert.equal(q.status(1012).unreported,0)
  assert.equal(q.status(1012).reserved,8)
  assert.equal(q.status(1012).spent,9)
  assert.equal(q.status(1012).overBudget,2)
  q.reconcile(b.ticket,0,'unused',1110)
  assert.equal(q.status(1110).overBudget,0)
  q.db.close()
})

test('a duplicate shell key aborts the import without replacing the original inventory',()=>{
  const q=new Queue(new DatabaseSync(':memory:'))
  q.sync(records)
  assert.throws(()=>q.sync([records[1],records[1]]),/duplicate/i)
  assert.equal(q.claim('a',1,10)?.key,records[0].key)
  q.db.close()
})

test('restoring a reviewed revision counts its shell once during a superseded lease',()=>{
  const q=new Queue(new DatabaseSync(':memory:'))
  const [first]=records
  q.sync([first])
  const a=q.claim('artist',1,10,1000)!
  q.submit(a.ticket,1,'pair',1001)
  q.review(a.ticket,'reviewer',true,'ok')
  q.sync([{...first,score:first.score+1}])
  const b=q.claim('artist',1,10,1002)!
  q.sync([first])
  const state=q.status(1003)
  assert.equal(state.current.total,1)
  assert.equal(state.current.accepted,1)
  assert.equal(state.reserved,1)
  assert.equal(state.unsettled[0].ticket,b.ticket)
  q.db.close()
})

test('the coverage map uses longitude before latitude and associates each marker with a ticket key',async()=>{
  const {coverageMap}=await import('./reconstruction.ts')
  const mapped=coverageMap(records)
  assert.equal(mapped.features.length,records.length)
  const [first]=mapped.features
  assert.equal(first.id,records[0].key)
  assert.equal(first.properties.family,'home')
  assert.deepEqual(first.geometry.coordinates,[35.1101337,47.8500899])
})

test('an adjusted exterior retains its original source identity and a tower is separate from its base',async()=>{
  const {readFileSync}=await import('node:fs')
  const all:Building[]=surveyCity.buildings
  const tower=all.find(b=>b.id===92417267)!
  const shifted:Building={...block,p:block.p.map(([x,z])=>[x+1,z])}
  const [a,b]=survey([tower,shifted],[tower,block])
  assert.equal(a.baseLevels,5)
  assert.equal(a.towerLevels,8)
  assert.equal(a.district,'poliak')
  assert.equal(a.styleSource,'src/april.ts')
  assert.equal(b.sourceKey,survey([block])[0].key)
  assert.notEqual(b.key,b.sourceKey)
  assert.ok(b.evidence.some(e=>e.kind==='inferred'&&e.claim.includes('Adjusted')))
})

test('curated evidence is scoped to one shell, requires provenance and reopens a reviewed record',()=>{
  const [row]=survey([block])
  const note={key:row.key,evidence:{kind:'observed' as const,claim:'Four bays',source:'Local survey',
    date:'2015-07',view:'west',rights:'reference only'}}
  assert.throws(()=>survey([block],[block],[{...note,key:'orphan'}]),/current shell key/)
  assert.throws(()=>survey([block],[block],[{...note,evidence:{...note.evidence,date:''}}]),/dated source/)
  const q=new Queue(new DatabaseSync(':memory:'))
  q.sync([row])
  const a=q.claim('artist',5,20)!
  q.submit(a.ticket,4,'first pass')
  q.review(a.ticket,'reviewer',true,'verified')
  const updated=survey([block,other],[block,other],[note])
  q.sync(updated)
  assert.equal(updated.find(r=>r.key===row.key)?.action,'inspect')
  assert.equal(updated.find(r=>r.key!==row.key)?.action,'source')
  assert.equal(q.status().current.accepted,0)
  assert.equal(q.status().spent,4)
})

test('shop nodes keep their host family while retail and industrial shells get distinct assignments',()=>{
  const classify=(type:string,shop?:string)=>survey([{...block,type,shop}])[0].family
  assert.equal(classify('apartments','bakery'),classify('apartments'))
  assert.equal(classify('retail'),'retail')
  assert.equal(classify('commercial'),'commercial')
  assert.equal(classify('market'),'retail')
  assert.equal(classify('school'),'civic')
  assert.equal(classify('industrial'),'industrial')
  assert.equal(classify('garage'),'outbuilding')
})
