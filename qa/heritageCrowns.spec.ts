import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyCity as city} from './surveyCity.ts'
import {avenueRoof} from '../src/avenueRoofPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {Building} from '../src/types.ts'
import {importSource} from './mount.mjs'

const buildings=city.buildings as Building[]
const {raisedSection,batches}=await importSource(`
  export {raisedSection} from './src/avenueRoof.ts'
  export {batches} from './src/masonry.ts'`)

// The two masonry parapets, the arched lookout and the ribbon attic are
// separate observations. Nearby flat roofs must not inherit these details.
const roofs=new Set([127596107,163557387,163553688,163552835,163553744,163552843,162775557])
test('all surveyed additions have their own host',()=>{
  assert.deepEqual(new Set(buildings.filter(b=>avenueRoof(b)).map(b=>b.id)),roofs)
})
for(const lod of [0,1,2])for(const id of roofs)test('roof '+id+' at LOD '+lod,()=>{
  const b=buildings.find(row=>row.id===id)!,{rise,tint}=buildingStyle(b)
  const {rows}=avenueRoof(b)!,mesh=batches()
  const top=rows*(id===163553744?2.78:rise)
  assert.ok(raisedSection(mesh,b,0,rise,tint,lod,()=>{}))
  const vertices:number[]=mesh.plain.positions
  assert.ok(vertices.every(Number.isFinite))
  const peak=Math.max(...vertices.filter((_,i)=>i%3===1))
  if(id===163552843||id===162775557)assert.ok(peak>top+.55)
  else if(id===163553744)assert.ok(peak>top+.27)
  else assert.ok(peak<top+.1)
  if(id===163553688){
    // The five circular vents are above the glazing, below the cornice.
    const vents=new Set<number>()
    for(let i=0;i<vertices.length;i+=3){
      if(Math.abs(vertices[i+1]-(top-.87))<.002)vents.add(Math.round(vertices[i]*100))
    }
    assert.ok(vents.size>=5)
  }
  if(id===127596107){
    const glass:number[]=mesh.glass.positions
    const heights=new Set(glass.filter((v,i)=>i%3===1&&v>rise+1.6).map(y=>Math.round(y*100)))
    assert.ok(heights.size>=4,'arched heads visible at every distance')
  }
})

// Independent map points, including the duplicated pin and the inter-building gap.
test('factory pins resolve against polygons, never the nearest residential address',async()=>{
  const {inside}=await import('../src/geography.ts')
  for(const [x,z,expected] of [[5556.79,5794.85,476045795],[5716.5,5755.59,0],
    [5501.42,5497.58,379448272],[5514.01,5848.27,354831757]]){
    const hits=buildings.filter(b=>inside(x,z,b.p)).map(b=>b.id)
    assert.deepEqual(hits,expected?[expected]:[])
  }
})
test('works on both industrial plots keep their levels without apartment balconies',()=>{
  for(const [id,levels] of [[354831757,2],[379448271,4],[379448272,2],[476045795,1]]){
    const b=buildings.find(row=>row.id===id)!
    const style=buildingStyle(b)
    assert.equal(style.levels,levels)
    assert.equal(style.domesticBalconies,false,String(id))
    assert.equal(buildingStyle({...b,type:'apartments'}).domesticBalconies,true)
  }
  assert.equal(buildingStyle(buildings.find(b=>b.id===476061706)!).domesticBalconies,true)
})

test('surveyed hangars and works lose only domestic balconies, not a storey or a doorway profile',()=>{
  const two=[154736088,163211836,375386793,385094733,385094746,385094767,385094862,385094929]
  for(const id of [...two,155135030,409585731,440123018]){
    const b=buildings.find(row=>row.id===id)!
    const s=buildingStyle(b)
    assert.equal(s.domesticBalconies,false,String(id))
    assert.equal(s.levels,two.includes(id)?2:3,String(id))
    assert.equal(s.small,false,String(id))
    assert.equal(buildingStyle({...b,type:'apartments'}).domesticBalconies,true,String(id))
  }
  // The same map tags on an unsurveyed outline are insufficient.
  for(const id of [1389242894,143232583,353906742]){
    assert.equal(buildingStyle(buildings.find(row=>row.id===id)!).domesticBalconies,true,String(id))
  }
})

test('surveyed public offices and fire stations exclude apartment balconies only on unclassified footprints',()=>{
  for(const id of [49037905,119031369,154736090,154998941,167623488,172933636,
    195056850,273089594,300567275,300571827,428167450,429945644]){
    const b=buildings.find(row=>row.id===id)!
    assert.equal(buildingStyle(b).domesticBalconies,false,String(id))
    assert.equal(buildingStyle({...b,type:'apartments'}).domesticBalconies,true,String(id))
  }
  assert.equal(buildingStyle(buildings.find(row=>row.id===300623072)!).domesticBalconies,true)
})
