import assert from 'node:assert/strict'
import {test} from 'node:test'
import {difference,matchView,report,route} from './realismReview.mjs'

test('comparison rejects camera or lighting changes including eye height',()=>{
  const row={settings:{id:'april',weather:'Clear',quality:1},live:[63,-489,-.894,.06,42,1.7]}
  matchView(row,structuredClone(row))
  assert.throws(()=>matchView(row,{...row,settings:{...row.settings,quality:0}}),/Incompatible/)
  assert.throws(()=>matchView(row,{...row,live:[63,-489,-.894,.06,42,1.8]}),/drift/)
})

test('pixel statistics use unamplified RGB and ignore alpha',()=>{
  const out=new Uint8ClampedArray(8)
  const a=[8,0,0,0,0,9,0,255],b=new Uint8Array(8)
  assert.deepEqual(difference(a,b,out),{percent:50,mean:17/6})
  assert.deepEqual([...out],[32,8,0,255,36,9,0,255])
  assert.throws(()=>difference(a,b.slice(4),out),/size/)
})

test('fixed-speed sampling follows turns and skips duplicate road points',()=>{
  const path=[[0,0],[0,0],[0,-1],[3,-1]]
  assert.deepEqual(route(path,2,2,2),[
    {x:0,z:0,yaw:0},{x:0,z:-1,yaw:Math.PI/2},{x:1,z:-1,yaw:Math.PI/2},{x:2,z:-1,yaw:Math.PI/2}
  ])
  assert.throws(()=>route(path,2,3,2),/too short/)
})

test('same-build reports explicitly identify repeat captures',()=>{
  assert.match(report({sha256:'abc',baseline:'abc',movies:[],records:[]}),/Same build/)
})
