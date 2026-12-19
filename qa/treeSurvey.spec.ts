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
  assert.equal(count,134972)
  assert.equal(survey.nodes.length,92)
})
test('only recorded conifers use fir silhouettes, no fabricated species in source data',()=>{
  assert.equal(treeForm('Picea',1),4)
  assert.equal(treeForm('needleleaved',2),4)
  assert.equal(treeForm('Quercus',3),0)
  assert.ok(treeForm('unknown',19)<4)
  assert.throws(()=>[...decodeCrowns(0,0,'AA==')])
})

test('OSM rows retain evidence and omit a mapped but treeless central divider',()=>{
  const rows=survey.rows!
  assert.equal(rows.length,52)
  const ids=new Set(rows.map(r=>r.id))
  assert.equal(ids.size,52)
  assert.equal(rows.find(r=>r.id===1354008574)!.stems.length,0)
  assert.ok(rows.find(r=>r.id===411350894)!.stems.length>0)
  const accepted:[number,number][]=[]
  for(const row of rows)for(const [x,z,h,d] of row.stems){
    assert.ok(h>=4&&h<=31&&d>=2.5&&d<=10)
    assert.ok(survey.nodes.every(([u,v])=>Math.hypot(x-u,z-v)>5))
    assert.ok(accepted.every(([u,v])=>Math.hypot(x-u,z-v)>=4))
    accepted.push([x,z])
  }
})

test('mapped genera and crown axes stay stable when only the close detail falls away',async()=>{
  const {crownPlanes}=await import('../src/treeSurvey.ts')
  const recorded=new Map([['Picea',4],['Quercus',0],['Catalpa',2]])
  for(const [, ,form,id] of survey.nodes)if(recorded.has(form))assert.equal(treeForm(form,id+1),recorded.get(form))
  for(const species of [0,1,2,3,4]){
    const near=crownPlanes(species,true),mid=crownPlanes(species,false)
    assert.equal(near.length,3)
    assert.equal(mid.length,2)
    assert.deepEqual(near.slice(0,2),mid)
    assert.equal(mid[0],0)
    assert.equal(mid[1],Math.PI/2)
  }
})
