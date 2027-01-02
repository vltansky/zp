import assert from 'node:assert/strict'
import test from 'node:test'
import {annotate,summaries} from './placeDossier.mjs'
import {groupRows} from './placeSpecialist.mjs'
import {approaches,checkDistrict} from './placeDistrict.mjs'

const sides=[{edge:0,length:20,v:-5},{edge:1,length:10,v:0},{edge:2,length:20,v:5},{edge:3,length:10,v:0}]
const item={way:8,sides,source:['tile'],rights:'local',date:'unknown'}
const index={kind:'wayback-roofs',items:[item]}
const lookup=()=>({way:8,names:['street'],shell:{tags:{height:'10'}},photos:[{source:'url',rights:'test'}],parts:[{id:4}],search:[{via:'name',status:'timeout'}]})
test('compact blind dossier separates failed searches and preserves source attribution',()=>{
  const [r]=summaries(index,[lookup()])
  assert.deepEqual(r.edges,[[0,'upper'],[2,'lower']])
  assert.deepEqual(r.missing,['name'])
  assert.equal(r.parts,1)
  assert.throws(()=>summaries(index,[]),/Missing/)
  const label={way:8,observation:'visible',source:['untrusted'],photoRefs:[0]}
  const {items:[note]}=annotate(index,[label],lookup)
  assert.deepEqual(note.source,item.source)
  assert.deepEqual(note.photos,lookup().photos)
  assert.deepEqual(note.parts,[])
  assert.throws(()=>annotate(index,[{...label,partRefs:[1]}],lookup),/Unknown reference/)
  assert.throws(()=>annotate(index,[{...label,way:2}],lookup),/Missing/)
})
test('specialists receive each target once and mixed geometry goes to wings',()=>{
  const {finish,equipment,wings}=groupRows([item,{...item,way:9,segments:[{count:1}]},{...item,way:10,parts:[{}],segments:[{}]}])
  assert.deepEqual([finish[0].way,equipment[0].way,wings[0].way],[8,9,10])
  assert.throws(()=>groupRows([item,item]),/Overlapping/)
})
test('whole scene review rejects missing, obstructed or reordered approaches',()=>{
  const a={id:'a',free:true,lost:false,clearance:{blocked:0}},b={...a,id:'b'}
  checkDistrict([a,b],[a,b])
  assert.throws(()=>checkDistrict([a,b],[b,a]),/Missing/)
  assert.throws(()=>checkDistrict([a,b],[a]),/Missing/)
  assert.throws(()=>checkDistrict([a],[{...a,clearance:{blocked:1}}]),/Invalid/)
})

test('street and roof views can use the same building in one manifest',()=>{
  const a={id:'h1-1'}
  assert.deepEqual([...approaches([a]),a].map(v=>v.id),['street-h1-1','h1-1'])
})
