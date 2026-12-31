import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Building,City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const city:City=surveyCity
const area=({p}:Building)=>Math.abs(p.reduce((sum,[x,z],i)=>{
  const [a,b]=p[(i+1)%p.length]
  return sum+(x-a)*(z+b)
},0))/2
const small=city.buildings.filter(b=>['house','detached'].includes(b.type)&&area(b)<=150)

test('the one-storey prior agrees with independent local floor labels, including exceptions retained by the model',()=>{
  const labelled=small.filter(b=>b.levels!=null||b.height!=null)
  assert.equal(labelled.length,905)
  assert.equal(labelled.filter(b=>b.levels===1).length,894)
  for(const b of labelled){
    const {levels,rise}=buildingStyle(b)
    if(b.levels!=null)assert.equal(levels,b.levels,String(b.id))
    if(b.height!=null)assert.ok(Math.abs(levels*rise-b.height)<.001)
  }
})

test('small unnumbered houses use the same prior as numbered neighbours on Artyleristiv and across town',()=>{
  const labelled=small.filter(b=>!b.number&&(b.levels!=null||b.height!=null))
  assert.equal(labelled.length,807)
  assert.equal(labelled.filter(b=>b.levels===1).length,804)
  const lots=small.filter(b=>!b.number&&b.levels==null&&b.height==null&&!b.shop&&!b.roof&&!b.name&&b.p.length>=3&&b.p.length<10)
  assert.ok(lots.length>2500)
  for(const b of lots){
    const style=buildingStyle(b)
    assert.ok(style.compact,String(b.id))
    assert.equal(style.levels,1,String(b.id))
  }
  for(const id of [475839310,475839311,475839312,475839313,475839314,475839315]){
    assert.ok(lots.some(b=>b.id===id),String(id))
  }
})

test('small numbered dwellings without conflicting use or height take the residential fallback',()=>{
  const lots=small.filter(b=>b.levels==null&&b.height==null&&!b.shop&&!b.roof&&!b.name&&b.number&&b.p.length<10)
  assert.ok(lots.length>100)
  for(const b of lots)assert.equal(buildingStyle(b).levels,1,String(b.id))
  const b=lots.find(b=>b.id===164447266)!
  assert.ok(b)
  assert.equal(buildingStyle({...b,number:undefined}).levels,1)
  for(const change of [{type:'yes'},{name:'Club'},{shop:'clothes'},{levels:2},{roof:'flat'},{height:6.4}]){
    assert.equal(buildingStyle({...b,...change}).levels,2)
  }
})
