import assert from 'node:assert/strict'
import test from 'node:test'
import {buildingStyle} from '../src/buildingStyle.ts'
import {kosmosPanoramaWalls,kosmosWalls} from '../src/kosmosPanels.ts'
import {schools} from '../src/schoolSites.ts'
import {surveyCity} from './surveyCity.ts'

test('Kosmos project matches keep their surveyed floor counts and housing use',()=>{
  const blocks=new Map(surveyCity.buildings.map(b=>[b.id,b]))
  assert.equal(new Set(kosmosWalls.map(([id])=>id)).size,18)
  const counts:Record<string,number>={}
  for(const [id,finish] of kosmosWalls){
    const b=blocks.get(id)!,style=buildingStyle(b)
    assert.equal(b.type,'apartments')
    assert.equal(style.levels,b.levels,String(id))
    assert.equal(style.block,finish,String(id))
    assert.equal(style.brick,finish==='brick',String(id))
    const k=finish+style.levels
    counts[k]=(counts[k]??0)+1
  }
  assert.deepEqual(counts,{panel5:2,panel9:7,brick9:1,brick14:8})
})

test('school 90 on Chumachenka belongs to the 1970 classroom footprint',()=>{
  const b=surveyCity.buildings.find(b=>b.id===195056747)!
  assert.equal(schools.get(b.id),90)
  assert.equal(b.number,'13-Б')
  assert.equal(buildingStyle(b).levels,4)
})

test('Kosmos panorama matches retain the five and nine storey apartment blocks',()=>{
  const blocks=new Map(surveyCity.buildings.map(b=>[b.id,b]))
  const levels:number[]=[]
  for(const [id] of kosmosPanoramaWalls){
    const b=blocks.get(id)!,style=buildingStyle(b)
    assert.equal(b.type,'apartments',String(id))
    assert.equal(style.levels,b.levels,String(id))
    assert.equal(style.block,'panel',String(id))
    assert.equal(style.brick,false,String(id))
    levels.push(style.levels)
  }
  assert.deepEqual(levels.sort(),[5,5,5,5,5,5,5,9,9,9,9,9,9])
})
