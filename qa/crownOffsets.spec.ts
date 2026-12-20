import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {decodeCrowns,streetCrown,type Survey} from '../src/treeSurvey.ts'
import * as payload from '../cityPayload.mjs'

type Shift=[number,number,number,number,string,number,number,number,number,number,number]
const {cityPayload,shiftCrowns}=payload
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
  const packed:Survey=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')).toString()).trees
  const actual=stems(packed.pages)
  const extras=JSON.parse(readFileSync('data/yardTrees.json','utf8')).concat(JSON.parse(readFileSync('data/frontGardens.json','utf8')).crowns,JSON.parse(readFileSync('data/canopyFill.json','utf8')))
  assert.equal(actual.size,points.size+extras.length)
  for(const [x,z,h,d,,u,v,now,old,green] of offsets){
    assert.deepEqual(points.get(x+','+z),[h,d])
    assert.ok(!actual.has(x+','+z))
    assert.deepEqual(actual.get(u+','+v),[h,d])
    assert.ok(Math.hypot(x-u,z-v)<=Math.min(4.5,d*.48))
    assert.ok(Math.hypot(u,v+144)>=145&&Math.hypot(x,z+144)>=145)
    assert.ok(now>=.82*h&&old>=.64*h&&green>=10)
    points.delete(x+','+z)
  }
  assert.ok(offsets.some(([x,z])=>x===-1051.25&&z===-735.25))
  for(const [key,dim] of points)assert.deepEqual(actual.get(key),dim,key)
  assert.deepEqual(packed.recovered,offsets.map(r=>r.slice(5,7)))
  assert.deepEqual(packed.nodes,survey.nodes)
  assert.deepEqual(packed.rows,survey.rows)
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
