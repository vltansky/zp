import {avenueTrees,besideAvenue,onAvenue} from '../src/avenueTrees.ts'
import type {Point,Road} from '../src/types.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decodeCrowns,streetCrown,type Survey} from '../src/treeSurvey.ts'
import {shiftCrowns} from '../cityPayload.mjs'
import {cityJson} from './sharedPayload.ts'
import {surveyCity} from './surveyCity.ts'

type Shift=[number,number,number,number,string,number,number,number,number,number,number]
const offsets:Shift[]=JSON.parse(readFileSync('data/crownOffsets.json','utf8'))

function stems(pages:Survey['pages']){
  const result=new Map<string,[number,number]>()
  for(const [i,j,encoded] of pages)for(const [x,z,h,d] of decodeCrowns(i,j,encoded)){
    const k=x+','+z
    assert.ok(!result.has(k),k)
    result.set(k,[h,d])
  }
  return result
}

test('both production builds consume the same number of survey points after resolving roadside occlusions',()=>{
  const survey:Survey=JSON.parse(readFileSync('data/trees.json','utf8'))
  const points=stems(survey.pages)
  const packed:Survey=JSON.parse(cityJson()).trees
  const actual=stems(packed.pages)
  const extras=JSON.parse(readFileSync('data/yardTrees.json','utf8')).concat(JSON.parse(readFileSync('data/frontGardens.json','utf8')).crowns,JSON.parse(readFileSync('data/canopyFill.json','utf8')),
    JSON.parse(readFileSync('data/islandTrees.json','utf8')))
  // Beside Sobornyi the avenue survey stands in for every other source.
  const roads=surveyCity.roads.filter(onAvenue)
  const edges=roads.flatMap((r:Road)=>r.p.slice(1).map((b,i)=>({r,a:r.p[i],b})))
  const asked=new Map<string,boolean>()
  const beside=(k:string)=>{
    let answer=asked.get(k)
    if(answer===undefined)asked.set(k,answer=besideAvenue(edges,...k.split(',').map(Number) as Point))
    return answer
  }
  for(const [x,z,h,d] of [...avenueTrees.values()].flat()){
    assert.deepEqual(actual.get(x+','+z),[h,d])
    actual.delete(x+','+z)
  }
  assert.ok(![...actual.keys()].some(beside))
  const cut=(xs:Iterable<string>)=>[...xs].filter(k=>!beside(k)).length
  const left=new Set(offsets.map(([x,z])=>x+','+z))
  const moved=[...points.keys()].filter(k=>!left.has(k)).concat(offsets.map(r=>r[5]+','+r[6]))
  assert.equal(actual.size,cut(moved)+cut(extras.map(([x,z]:Point)=>(Math.floor(x*2)/2+.25)+','+(Math.floor(z*2)/2+.25))))
  for(const [x,z,h,d,,u,v,now,old,green] of offsets){
    assert.deepEqual(points.get(x+','+z),[h,d])
    assert.ok(!actual.has(x+','+z))
    if(!beside(u+','+v))assert.deepEqual(actual.get(u+','+v),[h,d])
    assert.ok(Math.hypot(x-u,z-v)<=Math.min(4.5,d*.48))
    assert.ok(Math.hypot(u,v+144)>=145&&Math.hypot(x,z+144)>=145)
    assert.ok(now>=.82*h&&old>=.64*h&&green>=10)
    points.delete(x+','+z)
  }
  assert.ok(offsets.some(([x,z])=>x===-1051.25&&z===-735.25))
  for(const [key,dim] of points)if(!beside(key))assert.deepEqual(actual.get(key),dim,key)
  assert.deepEqual(packed.recovered,offsets.map(r=>r.slice(5,7)))
  assert.deepEqual(packed.nodes,survey.nodes)
  assert.deepEqual(packed.rows!.map(r=>r.stems),survey.rows!.map(r=>r.stems.filter(([x,z])=>!besideAvenue(edges,x,z))))
})

test('crowns that straddle a pavement leave headroom without changing ordinary trees or firs',()=>{
  const ordinary=streetCrown(13,10,0,false)
  assert.deepEqual(ordinary,{clearance:1.4,width:10})
  const moved=streetCrown(13,10,0,false,true)
  assert.ok(moved.clearance>=3&&moved.width<=8)
  assert.deepEqual(streetCrown(13,10,4,false,true),streetCrown(13,10,4,false))
  assert.deepEqual(streetCrown(13,10,0,true,true),streetCrown(13,10,0,true))
})

test('negative seams change owner once and stale or duplicate corrections fail loudly',()=>{
  const pages=[[-1,0,Buffer.from([255,0,13+224]).toString('base64')]]
  const row=[-.25,.25,13,10,'road',1.25,-.75]
  assert.deepEqual([...stems(shiftCrowns(pages,[row]))],[['1.25,-0.75',[13,10]]])
  assert.throws(()=>shiftCrowns(pages,[row,row]),/Duplicate/)
  assert.throws(()=>shiftCrowns([], [row]),/Rebuild/)
  assert.throws(()=>shiftCrowns(pages,[[-.25,.25,10,10,'road',1.25,-.75]]),/Stale/)
})
