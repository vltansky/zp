import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {decodeCrowns,treeForm,Species,type Survey} from '../src/treeSurvey.ts'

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
  assert.equal(count,159786)
  assert.equal(survey.nodes.length,102)
})
test('only recorded conifers use fir silhouettes, no fabricated species in source data',()=>{
  assert.equal(treeForm('Picea',1),4)
  assert.equal(treeForm('needleleaved',2),4)
  assert.equal(treeForm('Quercus',3),0)
  // Unknown genera draw from the local mix: never beech or fir, and a tall,
  // narrow survey crown is a pyramidal poplar.
  for(const setting of ['street','yard','wood'] as const)for(let seed=0;seed<400;seed++){
    const species=treeForm('unknown',seed,setting,9,6)
    assert.ok(species!==Species.beech&&species!==Species.fir&&species!==Species.poplar)
  }
  assert.equal(treeForm('unknown',3,'street',18,4),Species.poplar)
  assert.equal(treeForm('Aesculus',3),Species.chestnut)
  assert.equal(treeForm('Robinia',3),Species.acacia)
  assert.equal(treeForm('Betula',3),Species.birch)
  assert.equal(treeForm('Morus',3),Species.mulberry)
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
  for(const species of Object.values(Species)){
    const near=crownPlanes(species,true),mid=crownPlanes(species,false)
    assert.equal(near.length,3)
    assert.equal(mid.length,2)
    assert.deepEqual(near.slice(0,2),mid)
    assert.equal(mid[0],0)
    assert.equal(mid[1],Math.PI/2)
  }
})

test('each setting mixes several local species, chestnut leads the streets',()=>{
  for(const setting of ['street','yard','wood'] as const){
    const counts=new Map<number,number>()
    for(let seed=0;seed<100;seed++){const s=treeForm('unknown',seed,setting,9,6);counts.set(s,(counts.get(s)??0)+1)}
    assert.ok(counts.size>=5,setting)
    // Birch and mulberry are common in yards, belts and gullies.
    assert.ok(counts.has(Species.birch)&&counts.has(Species.mulberry),setting)
    assert.ok(Math.max(...counts.values())<=34,setting)
  }
  const street=new Map<number,number>()
  for(let seed=0;seed<100;seed++){const s=treeForm('unknown',seed,'street',9,6);street.set(s,(street.get(s)??0)+1)}
  assert.equal([...street].sort((a,b)=>b[1]-a[1])[0][0],Species.chestnut)
})
