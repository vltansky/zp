import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {selectedWays,checkReuse,attachResearch} from './placePlan.mjs'

test('survey selects unique signed ways, and an empty discrepancy list does not launch inspection',t=>{
  assert.deepEqual(selectedWays([1,-2,1]),[1,-2])
  assert.deepEqual(selectedWays({differences:[5],items:[{way:9}]}),[5])
  for(const ids of [[0],['1'],[1.2],{},null])assert.throws(()=>selectedWays(ids))
  const dir=mkdtempSync(join(tmpdir(),'empty-area-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'area.json')
  writeFileSync(path,'{"differences":[]}')
  const result=execFileSync(process.execPath,['qa/place.mjs','survey',path],{encoding:'utf8'})
  assert.deepEqual(JSON.parse(result),{ways:0,groups:[]})
})

test('reusing a survey requires a way, never a coordinate or spot',()=>{
  for(const target of ['0','-0','12.1','123,41','a','1e4','9007199254740993'])
    assert.throws(()=>checkReuse(target,{survey:'dir'}))
  assert.throws(()=>checkReuse('1',{survey:'dir',spot:'1,2'}))
  assert.throws(()=>checkReuse('1',{research:'dir'}))
  checkReuse('-12',{survey:'dir',research:'folder'})
})

test('queue research augments a local card without overwriting facts or unrelated sources',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'research-trial-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const card=join(dir,'inspect.json'),base={way:12,observations:[{value:null}],local:[{source:'original'}]}
  writeFileSync(card,JSON.stringify(base))
  const source={source:'archive',captured:'2016',rights:'local',visible:[{way:12,side:'east',findings:'brick'}]}
  writeFileSync(join(dir,'proof.refs.json'),JSON.stringify([source]))
  await assert.rejects(attachResearch(dir,13,dir),/Missing research/)
  assert.deepEqual(JSON.parse(readFileSync(card,'utf8')),base)
  await attachResearch(dir,12,dir)
  const updated=JSON.parse(readFileSync(card,'utf8'))
  assert.deepEqual(updated.local.map((r:{source:string})=>r.source),['archive','original'])
  assert.deepEqual(updated.observations,base.observations)
})
