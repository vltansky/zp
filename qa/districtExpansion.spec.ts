import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {distance,isDrive} from '../src/geography.ts'

const {world,city}=surveyWorld

// OSM ways on the approaches to each district, including the former map seams.
for(const id of [98730500,64911693,132510658,48688229,98850153,213770704,187931811,
  110246439,505487247,385776538,31960870,47895650,82404147,112612556,56234242]){
  test('clear carriageway throughout way '+id,()=>{
    const road=city.roads.find(r=>r.id===id)!
    assert.ok(isDrive(road))
    if(id===98730500)assert.ok(road.p.some(([x])=>x<8131)&&road.p.some(([x])=>x>9600))
    for(const [i,b] of road.p.slice(1).entries()){
      const a=road.p[i],steps=Math.ceil(distance(a,b))
      for(let j=0;j<=steps;j++){
        const x=a[0]+(b[0]-a[0])*j/steps,z=a[1]+(b[1]-a[1])*j/steps
        assert.ok(!world.wall(x,z,.95)&&!world.wet(x,z),[x,z].join())
      }
    }
  })
}

test('the eastern neighbourhoods have roads beyond the previous import filter',()=>{
  for(const [id,minX] of [[64911693,10200],[31960368,8700],[163063852,8300],[132510658,12000]]){
    assert.ok(city.roads.some(r=>r.id===id&&isDrive(r)&&r.p.some(([x])=>x>minX)),String(id))
  }
})
