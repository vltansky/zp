import assert from 'node:assert/strict'
import {test} from 'node:test'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {addChange,mapChanges,readChanges,changePoints} from '../changelog.mjs'
import {groupChanges,recentChanges} from '../src/mapChanges.ts'

test('map dates follow Kyiv midnight, including today, and visits compare IDs',()=>{
  const now=new Date('2026-12-31T22:10Z')
  const rows=['2027-01-01','2027-01-01','2026-12-26','2026-12-25','2026-12-03','2026-12-02'].map((date,i)=>({date,id:String(i),text:'',points:[]}))
  for(const [days,n] of [[1,2],[7,3],[30,5]])assert.deepEqual(recentChanges(rows,days,new Set(),now),rows.slice(0,n))
  assert.deepEqual(recentChanges(rows,0,new Set(['0']),now),rows.slice(1))
})

test('pins separate with zoom, identical points stay reachable together',()=>{
  const entry={date:'2027-01-01',text:'',id:'a',points:[]}
  const pins=[0,0,100].map(x=>({entry,p:[x,0] as [number,number]}))
  assert.equal(groupChanges(pins,.1).length,1)
  assert.deepEqual(groupChanges(pins,1).map(g=>g.pins.length),[2,1])
})

test('only located entries are emitted, with validated, deduplicated coordinates',()=>{
  const dir=mkdtempSync(join(tmpdir(),'zp-map-'))
  addChange('Загальна зміна',dir)
  addChange('Два місця',dir,undefined,{place:['home','home'],at:['10,20']})
  const entries=mapChanges(readChanges(dir))
  assert.equal(entries.length,1)
  assert.equal(entries[0].points.length,2)
  assert.deepEqual(entries[0].points[1],[10,20])
  assert.equal(changePoints({building:['164367169']}).length,1)
  for(const args of [{building:['x']},{place:['?']},{at:['10,']},{at:['1,999999']}])
    assert.throws(()=>changePoints(args))
})

test('archived and new pins stay inside the playable city',()=>{
  const rows=mapChanges()
  assert.ok(rows.length)
  for(const row of rows)assert.deepEqual(changePoints({at:row.points.map(String)}),row.points,row.id)
})
