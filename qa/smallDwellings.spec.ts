import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Building,City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const area=({p}:Building)=>Math.abs(p.reduce((sum,[x,z],i)=>{
  const [a,b]=p[(i+1)%p.length]
  return sum+(x-a)*(z+b)
},0))/2
const small=city.buildings.filter(b=>['house','detached'].includes(b.type)&&area(b)<=150)

test('the one-storey prior agrees with independent local floor labels, including exceptions retained by the model',()=>{
  const labelled=small.filter(b=>b.levels!=null||b.height!=null)
  assert.equal(labelled.length,443)
  assert.equal(labelled.filter(b=>b.levels===1).length,437)
  for(const b of labelled){
    const {levels,rise}=buildingStyle(b)
    if(b.levels!=null)assert.equal(levels,b.levels,String(b.id))
    if(b.height!=null)assert.ok(Math.abs(levels*rise-b.height)<.001)
  }
})

test('small numbered dwellings without conflicting use or height take the residential fallback',()=>{
  const lots=small.filter(b=>b.levels==null&&b.height==null&&!b.shop&&!b.roof&&!b.name&&b.number&&b.p.length<10)
  assert.ok(lots.length>100)
  for(const b of lots)assert.equal(buildingStyle(b).levels,1,String(b.id))
  const b=lots.find(b=>b.id===164447266)!
  assert.ok(b)
  for(const change of [{type:'yes'},{name:'Club'},{shop:'clothes'},{number:undefined},{levels:2},{roof:'flat'},{height:6.4}]){
    assert.equal(buildingStyle({...b,...change}).levels,2)
  }
})
