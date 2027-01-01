import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {region,selection,findings,differs} from './cityInspect.mjs'
import {indexPhotos,periodPhotos} from './cityReferences.mjs'
import {project} from './cityFacts.mjs'

test('district windows use the existing survey projection, independently of the administrative HUD',()=>{
  for(const [name,point] of [
    ['baburka',[35.026,47.832]],['Кічкас',[35.15,47.89]],['Піски',[35.183,47.781]]
  ] as const){
    assert.ok(region(name)(project(point)))
    assert.ok(!region(name)([0,0]))
  }
  assert.ok(region('Хортицький район')([-4343,3351]))
  assert.ok(!region('invalid')([-4343,3351]))
})

test('a point in the long wing outranks the nearest centroid and list IDs are not silently filtered',t=>{
  const folder=mkdtempSync(join(tmpdir(),'inspect-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const buildings=[{id:1,p:[[-4,0],[96,0],[96,10],[-4,10]]},{id:2,p:[[-3,12],[1,12],[1,14]]}]
  assert.deepEqual([...selection('-1,9',{},buildings)],[1])
  assert.deepEqual([...selection('-1,14',{},buildings)],[2])
  assert.throws(()=>selection('1,',{},buildings),/x,z/)
  const list=join(folder,'ids.json')
  writeFileSync(list,'[1,1,2,999]')
  assert.deepEqual([...selection(undefined,{list},buildings)],[1,2,999])
  assert.throws(()=>selection('1',{list},buildings))
  writeFileSync(list,'[]')
  assert.throws(()=>selection(undefined,{list},buildings),/nonempty/)
})

test('inspection keeps conflicts, accepted and later differences, missing measurements and occlusions distinct',()=>{
  const house={b:{id:43},levels:5}
  const fact={way:43,fact:'levels',value:9,captured:'2016'}
  for(const row of [{...fact,captured:'2020'},{...fact,accepted:'hand model'},{...fact,value:null}]){
    assert.ok(!differs(findings([row],house)))
  }
  const conflict=findings([fact,{...fact,value:5}],house)
  assert.equal(conflict.conflicts.length,1)
  assert.equal(conflict.discrepancies[0].drawn,5)
  assert.ok(differs(conflict))
  const unknown=findings([{...fact,fact:'entrances'}],house)
  assert.equal(unknown.discrepancies.length,0)
  assert.ok(differs(unknown))
})

test('one local source can describe several walls across worktrees, without leaking through symlinks',t=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'refs-')))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const roots=['a','b'].map(n=>join(root,n))
  for(const dir of roots)mkdirSync(dir)
  const manifest=join(roots[1],'sample.refs.json'),photo=join(roots[1],'photo.jpg')
  const item={source:'survey',rights:'reference only',captured:'2016-08',file:'photo.jpg',at:[4,5],heading:80,
    visible:[{way:7,side:'west',occluded:'tree'},{way:8,side:'east',findings:'brick'}]}
  const save=(fields={})=>writeFileSync(manifest,JSON.stringify([{...item,...fields}]))
  save()
  writeFileSync(photo,'placeholder')
  const records=indexPhotos(roots,new Set([7,8]))
  assert.equal(records.get(7)[0].local,photo)
  assert.equal(records.get(7)[0].occluded,'tree')
  assert.equal(records.get(8)[0].findings,'brick')
  assert.ok(!indexPhotos(roots,new Set([8])).has(7))
  save({captured:'2016-02-31'})
  assert.throws(()=>indexPhotos(roots,new Set([7])),/Invalid photograph/)
  save({file:'../beyond.jpg'})
  assert.throws(()=>indexPhotos(roots,new Set([7])),/outside/)
  symlinkSync(photo,join(roots[0],'out.jpg'))
  writeFileSync(join(roots[0],'other.refs.json'),JSON.stringify([{...item,file:'out.jpg'}]))
  assert.throws(()=>indexPhotos(roots,new Set([7])),/Invalid local/)
  assert.deepEqual(periodPhotos(roots,'156580012-different-shell'),[])
})
