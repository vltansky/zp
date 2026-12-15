import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {decodeCrowns,treeForm,type Survey} from '../src/treeSurvey.ts'

const survey:Survey=JSON.parse(readFileSync(new URL('../data/trees.json',import.meta.url),'utf8'))
test('signed page ownership, stem priority and height survive packing',()=>{
  const keys=new Set<string>()
  let count=0
  for(const [i,j,encoded] of survey.pages){
    const key=i+','+j
    assert.ok(!keys.has(key));keys.add(key)
    const stems=survey.nodes.filter(([x,z])=>Math.abs(x-128*i-64)<70&&Math.abs(z-128*j-64)<70)
    for(const [x,z,h,d] of decodeCrowns(i,j,encoded)){
      assert.equal(Math.floor(x/128),i)
      assert.equal(Math.floor(z/128),j)
      assert.ok(h>=6&&h<=31&&d>=3&&d<=10)
      assert.ok(stems.every(([a,b])=>Math.hypot(a-x,b-z)>4.64))
      count++
    }
  }
  assert.equal(count,122071)
  assert.equal(survey.nodes.length,92)
})
test('only recorded conifers use fir silhouettes, no fabricated species in source data',()=>{
  assert.equal(treeForm('Picea',1),4)
  assert.equal(treeForm('needleleaved',2),4)
  assert.equal(treeForm('Quercus',3),0)
  assert.ok(treeForm('unknown',19)<4)
  assert.throws(()=>[...decodeCrowns(0,0,'AA==')])
})
