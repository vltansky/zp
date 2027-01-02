import assert from 'node:assert/strict'
import {test} from 'node:test'
import {streetViews} from './placeStreet.mjs'

test('a street keeps two different viewpoints for every signed way',()=>{
  const ids=[123,-45]
  const poses=ids.flatMap(way=>[1,2,3].map(x=>({id:'h'+way+'-'+x,x:x*10,z:0})))
  assert.deepEqual(streetViews(ids,poses).map(p=>p.id),['h123-1','h123-2','h-45-1','h-45-2'])
  assert.deepEqual(streetViews([123],[poses[0],{...poses[1],x:10},poses[2]]),[poses[0],poses[2]])
  assert.deepEqual(streetViews(ids,poses,true),poses)
  assert.throws(()=>streetViews(ids,poses.slice(1,4)),/two angles/)
  assert.throws(()=>streetViews([123],poses,true),/outside/)
  assert.throws(()=>streetViews(ids,poses.map(p=>({...p,x:1}))),/Duplicate/)
})
