import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bond,precast,stairBands} from '../src/bond.ts'

test('facade courses align to slab heights without affecting the plinth or the next wall',()=>{
  const layout=new Bond()
  layout.panels(4,7,9,3.05,.65,false)
  layout.panels(16,10,9,3.05,.65,true)
  const values=layout.pack(24)
  assert.equal(values.length,96)
  assert.ok(values.slice(0,16).every(v=>v===0))
  assert.ok(values.slice(32,64).every(v=>v===0))
  assert.ok(values.slice(80).every(v=>v===0))
  assert.equal(values[20],3.5)
  assert.equal(values[68],10)
  assert.ok(Math.abs(values[17]-(.65-.268)/3.05)<1e-5)
  assert.ok(Math.abs(values[25]-(9+(.66-.268)/3.05))<1e-5)
  assert.equal(values[18],1)
  assert.equal(values[70],2)
})

test('a single stone wall carries the full bond, preserving block dimensions in metres',()=>{
  const layout=new Bond()
  layout.ashlar(0,145.54,18.69)
  const values=layout.pack(4)
  assert.equal(values.length,16)
  assert.equal(values[2],3)
  assert.ok(Math.abs(values[8]*.819-145.54)<1e-4)
  assert.ok(Math.abs(values[9]*.392-18.69)<1e-4)
})
test('grooved render counts whole half-metre courses and keeps its own mode',()=>{
  const layout=new Bond()
  layout.courses(0,59,2.62)
  const values=layout.pack(4)
  assert.equal(values[2],4)
  assert.equal(values[9],5)
})
test('only mapped concrete 9-storey apartments use the tiled stair treatment',()=>{
  const b={type:'apartments',levels:9,material:'concrete'}
  assert.equal(precast(b),true)
  assert.equal(precast({...b,material:undefined}),false)
  assert.equal(precast({...b,levels:5}),false)
  assert.equal(precast({...b,type:'office'}),false)
  const [[a,h],[b2,h2]]=stairBands(3.05)
  assert.ok(a>.3&&a+h<b2-.17&&b2+h2<3.05)
})
