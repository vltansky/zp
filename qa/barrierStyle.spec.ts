import {detailBlocked} from '../src/mapDetail.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {barrierStyle} from '../src/barrierStyle.ts'

test('unmeasured barriers keep the neutral scene dimensions',()=>{
  assert.deepEqual(barrierStyle({id:'f',kind:'fence',p:[[0,0],[1,0]]}),{
    height:1.69,wood:false,hedge:false,solid:false,mesh:false,railing:false,
  })
  assert.equal(barrierStyle({id:'w',kind:'wall',p:[[0,0],[1,0]]}).height,1.8)
})

test('explicit dimensions and construction tags control only the mapped barrier',()=>{
  assert.deepEqual(barrierStyle({id:'f',kind:'fence',p:[[0,0],[1,0]],height:1.2,
    fenceType:'wire',material:'steel'}),{
    height:1.2,wood:false,hedge:false,solid:false,mesh:true,railing:false,
  })
  assert.equal(barrierStyle({id:'f',kind:'fence',p:[[0,0],[1,0]],
    fenceType:'split_rail'}).wood,true)
  assert.equal(barrierStyle({id:'f',kind:'fence',p:[[0,0],[1,0]],
    fenceType:'railing'}).railing,true)
  assert.equal(barrierStyle({id:'f',kind:'fence',p:[[0,0],[1,0]],
    fenceType:'hedge'}).hedge,true)
})

test('a hedge occupies its planted width and ends at the mapped gate',()=>{
  const hedge={id:'h',kind:'fence',fenceType:'hedge',p:[[0,0],[6,0]] as [number,number][]}
  assert.ok(detailBlocked(hedge,3,.31,.02))
  assert.ok(!detailBlocked(hedge,3,.56,.02))
  assert.ok(!detailBlocked(hedge,6.65,0,.02))
  assert.ok(!detailBlocked({...hedge,fenceType:'metal'},3,.31,.02))
})
