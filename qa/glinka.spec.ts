import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const ring=city.buildings.find(b=>b.id===162825890)!.p.slice().reverse()

test('Glinka preserves the six shafts, ridge and street entrance through all three distances',async()=>{
  // Bundle the actual Face class because Node stripping cannot lower its parameter properties.
  const result=await build({entryPoints:['src/glinka.ts'],write:false,bundle:true,format:'esm',platform:'node',loader:{'.png':'empty','.jpg':'empty','.webp':'empty'}})
  const {glinka}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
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
