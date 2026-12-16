import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {finishFor,looseRoad,wheelOffsets} from '../src/roadFinish.ts'
import type {Road} from '../src/types.ts'

const roads:Road[]=JSON.parse(readFileSync('data/city.json','utf8')).roads
const byId=(id:number)=>roads.find(r=>r.id===id)!

test('mapped surfaces override assumptions based on road hierarchy',()=>{
  assert.equal(finishFor(byId(371204294)),'earth')
  assert.equal(finishFor(byId(973606347)),'gravel')
  assert.equal(finishFor(byId(1451573421)),'asphalt')
  assert.equal(finishFor(byId(1083972676)),'plates')
  assert.equal(finishFor(byId(1083968932)),'pavers')
  assert.equal(finishFor(byId(277248101)),'sand')
  assert.equal(finishFor({...byId(277248101),surface:'concrete'}),'concrete')
  assert.equal(finishFor(byId(1414927942)),'compacted')
})

test('dirt and gravel lack asphalt lane paint and kerbs, while hand-built courts keep their finish',()=>{
  for(const s of ['ground','unpaved','sand','gravel','dirt','compacted']){
    assert.ok(looseRoad({...byId(371204294),surface:s}))
  }
  assert.equal(finishFor(byId(528866314)),'authored')
  assert.equal(finishFor(byId(31960621)),'authored')
  assert.equal(finishFor(byId(36577543)),'authored')
  assert.equal(finishFor(byId(372796971)),'bridge')
  for(const r of roads.filter(r=>r.surface&&!r.bridge)){
    assert.ok(finishFor(r)!=='unknown')
  }
})

test('tyre tracks stay inside mapped lanes on narrow drives and multi-lane streets',()=>{
  assert.deepEqual(wheelOffsets({...byId(371204294),w:2.1}),[])
  assert.equal(wheelOffsets({...byId(371204294),w:3.2}).length,2)
  assert.equal(wheelOffsets({...byId(371204294),w:10.05,lanes:3}).length,6)
  for(const r of roads){
    const offsets=wheelOffsets(r)
    assert.ok(offsets.length<=16)
    for(let i=0;i<offsets.length;i++){
      assert.ok(Math.abs(offsets[i])<r.w/2-.24)
      if(i>0)assert.ok(offsets[i]-offsets[i-1]>.48)
    }
  }
})
