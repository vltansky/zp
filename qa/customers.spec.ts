import assert from 'node:assert/strict'
import test from 'node:test'
import {castSeed,customer,walkTo} from '../src/games/customers.ts'
import {features,garb} from '../src/portrait.ts'
import type {World} from '../src/geography.ts'

const flat={ground:()=>12} as unknown as World
test('every kind of customer finds a matching street face',()=>{
  for(const woman of [true,false])for(const age of ['young','adult','old'] as const)for(const cap of woman?[false]:[false,true]){
    const seen=new Set<number>()
    for(let i=0;i<60;i++){
      const seed=castSeed(i*16411,{woman,age,cap}),f=features(seed),years=f.tile%4
      assert.equal(f.tile<4,woman);assert.equal(f.cut==='cap',cap)
      assert.ok(age==='old'?years===3:age==='young'?years===0:years===1||years===2)
      seen.add(seed)
    }
    assert.ok(seen.size>40,'the same few faces come back')
  }
})
test('customers wear summer sleeves whatever their seed says',()=>{
  for(let seed=0;seed<400;seed++)assert.ok(customer(flat,seed,0,0,0).garb!>=3)
  assert.ok(Array.from({length:400},(_,i)=>garb(i)).some(v=>v<3),'the street itself still has long sleeves')
})
test('a customer walks up, faces the window and stands still at any frame rate',()=>{
  for(const hz of [10,30,120]){
    const w=customer(flat,31,4.3,.7,0),facing=Math.PI
    let last=Infinity
    for(let i=0;i<hz*7;i++){
      const left=walkTo(w,flat,0,0,facing,1/hz)
      assert.ok(left<=last+1e-9,'walked away from the spot');last=left
      assert.ok(w.blend>=0&&w.blend<=1&&w.rest>=0&&w.rest<1&&w.waiting!<=.65)
    }
    assert.ok(Math.hypot(w.x,w.z)<.03,hz+' Hz stops short')
    assert.ok(Math.abs(Math.sin((w.heading-facing)/2))<.01,'looks aside')
    assert.equal(w.blend,0);assert.equal(w.y,12);assert.equal(w.waiting,.65)
    const phase=w.phase
    walkTo(w,flat,0,0,facing,1/hz)
    assert.ok(w.phase-phase<.02,'feet keep walking on the spot')
  }
})
