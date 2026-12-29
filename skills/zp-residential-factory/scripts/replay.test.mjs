import {test} from 'node:test'
import assert from 'node:assert/strict'
import {replay} from './replay.mjs'

const edge={a:[0,10],b:[80,10],r:{type:'service',w:4,id:123},len:80}
const world={street:()=>({edge}),near:()=>({edges:[edge]})}
const api={
  sobornyi155Wings:()=>false,walls:()=>[{a:[0,0],end:[80,0],length:80,edge:0}],
  distance:([x,y],[u,v])=>Math.hypot(x-u,y-v),
  nearest:(x,y,a)=>[x,a[1]],blocked:()=>false,clearThreshold:()=>true,
  target:(w,f,p)=>[p[0],10],pathLink:()=>undefined
}
const route=x=>({source:'facade',p:[x,0],to:[x,10]})
const call=x=>[1,0,x,0]
const check=(walks=[route(10)],calls=[call(16)],hooks={},w=world)=>
  replay({...api,...hooks},w,{},walks,calls)

test('reprojects both endpoints without changing the plan',()=>{
  const a=route(10)
  const [r]=check([a])
  assert.deepEqual(a,route(10))
  assert.equal(r.control,true)
  assert.equal(r.status,'same road')
  assert.equal(r.shift_m,6)
  assert.equal(r.trial_id,123)
  assert.deepEqual(check([{...a,source:'lane'}]),[])
})

test('missing door, equally near calls and failed controls abstain',()=>{
  assert.equal(check(undefined,[])[0].status,'no unique call')
  assert.equal(check(undefined,[call(8),call(12)])[0].status,'no unique call')
  assert.equal(check([{...route(10),to:[11,10]}])[0].status,'control failed')
  assert.equal(check(undefined,undefined,{target:(w,f,p)=>p[0]===10?[10,10]:null})[0].status,'no route')
})

test('do not merge two walks or assign a road from a junction',()=>{
  const pair=[route(10),route(20)]
  assert.ok(check(pair).every(r=>r.status==='shared call'))
  assert.ok(check(pair,[call(14),call(16)]).every(r=>r.status==='spacing'))
  const junction={...world,near:()=>({edges:[edge,{...edge,r:{...edge.r,id:456}}]})}
  assert.equal(check(undefined,undefined,{},junction)[0].status,'unknown road')
})

test('exceptional wings stay out of the ordinary search',()=>{
  assert.deepEqual(check([route(10),{...route(30),source:'lane'}],[],{sobornyi155Wings:()=>[{}]}),
    [{walk:0,status:'special wings'}])
})
