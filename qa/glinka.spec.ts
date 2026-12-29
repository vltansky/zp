import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'
import {importSource} from './mount.mjs'

const city:City=surveyCity
const ring=city.buildings.find(b=>b.id===162825890)!.p.slice().reverse()

test('Glinka preserves the six shafts, ridge and street entrance through all three distances',async()=>{
  // Bundle the actual Face class because Node stripping cannot lower its parameter properties.
  const {glinka}=await importSource("export * from './src/glinka.ts'")
  let last=Infinity
  for(const lod of [0,1,2]){
    const vertices:number[][]=[]
    const batch={vertex(...v:number[]){vertices.push(v)},quad(){}}
    glinka({plain:batch,stucco:batch,glass:batch,sign:batch},ring,78,75,lod,()=>78)
    assert.ok(vertices.every(v=>v.every(Number.isFinite)))
    assert.ok(vertices.length<last)
    last=vertices.length
    assert.ok(Math.abs(Math.max(...vertices.map(v=>v[1]))-101.3)<.001)
    const shafts=vertices.filter(([,y,,color])=>color===0xd6bda0&&Math.abs(y-78.01)<.001)
    assert.equal(shafts.length,6*12)
    for(const [x,,z] of shafts)assert.ok(x>-724.3&&z<-1064)
  }
})
