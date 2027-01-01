import {test} from 'node:test'
import assert from 'node:assert/strict'
import {civicLabels,isSchool,schools} from '../src/schoolSites.ts'
import type {City} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'
import {surveyCity} from './surveyCity.ts'
import {importSource} from './mount.mjs'

const city:City=surveyCity

test('unnumbered classroom wings and school 65 use institutional detailing',async()=>{
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  for(const id of [164367178,379096451,194727930,164041904,60905951,103801283,475669939]){
    const block=city.buildings.find(b=>b.id===id)!
    assert.equal(buildingStyle(block).publicHall,true,String(id))
  }
  assert.equal(schools.get(379096451),65)
})

test('school 31 has two classroom blocks and just one numbered entrance',async()=>{
  const {inside}=await import('../src/geography.ts')
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const apartments=city.buildings.filter(b=>b.type==='apartments')
  const candidates=city.campuses!.filter(t=>t.type==='school').flatMap(t=>
    apartments.filter(b=>b.p.every(([x,z])=>inside(x,z,t.p))).map(b=>[t.id,b.id]))
  // No confirmed school use for the separate outline at lyceum 79 (quarter20-sw.md).
  assert.deepEqual(candidates.sort(),[['w163553763',163553753],['w164362735',164356391]])
  const wing=city.buildings.find(b=>b.id===163553753)!
  assert.equal(wing.number,'4')
  assert.ok(isSchool(wing))
  assert.equal(schools.has(wing.id),false)
  assert.equal(schools.get(163553702),31)
  const style=buildingStyle(wing)
  assert.ok(style.publicHall&&!style.domesticBalconies&&style.brick)
  assert.equal(style.tint,buildingStyle(city.buildings.find(b=>b.id===163553702)!).tint)
})

test('a school number on the map must not stamp a green shop fascia on every long wall',async()=>{
  const source=`
    import {Face} from './src/masonry.ts'
    import {schools} from './src/schoolSites.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(blocks){
      const violations=[],gable=[],signs=[]
      const poly=Face.prototype.poly
      const original=Face.prototype.text
      try{
        for(const block of blocks)for(const lod of [0,1,2]){
          Face.prototype.poly=function(a,b,c,d,color,shade){
            if(block.id===273097791&&color===0x993f33)gable.push(...[a,b,c,d].map(point=>point[1]))
            return poly.call(this,a,b,c,d,color,shade)
          }
          let count=0
          Face.prototype.text=function(label){
            if(block.id===82513303||block.id===163207055)signs.push([block.id,lod,label])
            if(!String(label).startsWith('ШКОЛА №'))return
            if(block.id===311086256||block.id===1195063276)signs.push([block.id,lod,label])
            const number=schools.get(block.id)
            if(!number||label!=='ШКОЛА №'+number||lod===2||++count>1)violations.push([block.id,lod,label])
          }
          const group=buildBuildings([block],()=>0,lod)
          group.traverse(o=>o.geometry?.dispose())
        }
      }finally{Face.prototype.text=original;Face.prototype.poly=poly}
      return {violations,signs,height:Math.max(...gable)-Math.min(...gable)}
    }`
  const {sample}=await importSource(source)
  const blocks=city.buildings.filter(isSchool)
  // Keep later identifications separate so they cannot mask a missing original wing.
  assert.equal(blocks.filter(b=>b.id!==378530127&&b.id!==354840752&&b.id!==164367211&&b.id!==311086256&&b.id!==82513303&&b.id!==154159415&&b.id!==163553753&&b.id!==158438473&&b.id!==200241859).length,120)
  assert.deepEqual(blocks.filter(b=>b.id===200241859).map(b=>b.type),['yes'])
  assert.deepEqual(blocks.filter(b=>b.id===154159415).map(b=>schools.get(b.id)),[109])
  assert.deepEqual(blocks.filter(b=>b.id===164367211).map(b=>b.type),['yes'])
  assert.equal(schools.has(164367211),false)
  assert.deepEqual(blocks.filter(b=>b.id===354840752).map(b=>b.name),['Школа №3'])
  assert.equal(blocks.filter(b=>b.id===378530127).length,1)
  assert.equal(schools.get(378530127),70)
  const {violations,height,signs}=sample(blocks)
  const labels=civicLabels(city)
  assert.equal(labels.filter(([,label])=>label==='Музична школа №4').length,1)
  // The two specialist schools get their entrances from the town plan.
  // Use the prepared building here, retaining the raw city check above.
  const {packedWorld}=await import('./packedWorld.ts')
  const sports=packedWorld.world.city.buildings.filter(b=>b.id===163207055)
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const sport=buildingStyle(sports[0])
  assert.equal(sport.levels,2)
  assert.ok(sport.brick&&sport.publicHall)
  assert.deepEqual(sample(sports).signs,[
    [163207055,0,'ШКОЛА ФІЗИЧНОЇ КУЛЬТУРИ №18'],[163207055,1,'ШКОЛА ФІЗИЧНОЇ КУЛЬТУРИ №18']
  ])
  const music=surveyWorld.world.city.buildings.filter(b=>b.id===82513303)
  assert.deepEqual(sample(music).signs,[
    [82513303,0,'МУЗИЧНА ШКОЛА №4'],[82513303,1,'МУЗИЧНА ШКОЛА №4']
  ])
  for(const [id,n] of [[311086256,46],[1195063276,36]]){
    assert.equal(schools.get(id),n)
    assert.equal(labels.filter(([,label])=>label==='№'+n).length,1)
    assert.deepEqual(signs.filter(([way]:number[])=>way===id),[[id,0,'ШКОЛА №'+n],[id,1,'ШКОЛА №'+n]])
  }
  assert.deepEqual(violations,[])
  assert.ok(height>.3&&height<.8,'school 23 gable below classroom windows, measured '+height)
})

test('the photographed school porches rise from the local grade on walkable stairs',async()=>{
  const {World}=await import('../src/geography.ts')
  const world=surveyWorld.world
  for(const id of [379096451,103801287,273097791]){
    const list=world.approaches.filter(a=>a.buildingId===id)
    assert.equal(list.length,1,String(id))
    const a=list[0],s=a.steps!
    assert.ok(a.paved(a.x-a.v*6,a.z+a.u*6),'clear paved apron '+id)
    let previous=-Infinity
    for(let j=s.count+1;j>=0;j--){
      const d=s.landing+(j-.5)*.34
      const x=a.x-a.v*d,z=a.z+a.u*d
      assert.ok(!world.wall(x,z,.32),String(id))
      const level=world.ground(x,z)
      assert.ok(j===s.count+1||level>=previous-.025&&level-previous<.21,String(id)+' step '+j)
      previous=level
    }
    assert.ok(Math.abs(previous-a.floor)<.01)
  }
})

test('Poliakova 9 has one school 93 label and no apartment balconies',async()=>{
  const {buildingStyle}=await import('../src/buildingStyle.ts')
  const block=city.buildings.find(b=>b.id===158438473)!
  assert.equal(block.number,'9')
  assert.equal(schools.get(block.id),93)
  assert.equal(civicLabels(city).filter(([,name])=>name==='№93').length,1)
  const style=buildingStyle(block)
  assert.ok(style.publicHall&&!style.domesticBalconies)
  for(const id of [158445503,158445519])assert.ok(!isSchool(city.buildings.find(b=>b.id===id)!))
})
