import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stairBays} from '../src/stairBays.ts'

test('a centred stair on an even grid keeps windows, balcony slabs and belts clear on both sides',()=>{
  for(const width of [16.98,22.9,24.38]){
    const bays=stairBays(width,Math.floor(width/3.44),[width/2])
    assert.ok(bays)
    const entries=bays.filter(v=>v.entry)
    assert.deepEqual(entries.map(v=>v.x),[width/2])
    const windows=bays.filter(v=>!v.entry)
    assert.ok(windows.length>=4)
    for(const {x,span} of windows){
      assert.ok(Math.abs(x-width/2)-span/2>=1.399)
      assert.ok(windows.some(v=>Math.abs(v.x+x-width)<1e-7))
    }
  }
})

test('surveyed stairs own their coordinates, independent of node order',()=>{
  const points=[46.8,8.7,26.3]
  const bays=stairBays(61,19,points)!
  assert.deepEqual(bays.filter(v=>v.entry).map(v=>v.x),[8.7,26.3,46.8])
  assert.equal(points[0],46.8)
  for(const [i,b] of bays.entries()){
    assert.ok(b.x-b.span/2>=-1e-7&&b.x+b.span/2<=61.00001)
    if(i)assert.ok(b.x-b.span/2>=bays[i-1].x+bays[i-1].span/2-1e-7)
  }
  assert.equal(stairBays(30,8,[]),undefined)
  assert.equal(stairBays(30,8,[.42]),undefined)
  assert.equal(stairBays(30,8,[7,8]),undefined)
})
