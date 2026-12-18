import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {City} from '../src/types.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const building=(id:number)=>city.buildings.find(b=>b.id===id)!
test('side streets retain the fourth row at Steelworkers 11 and the three rows behind 179',()=>{
  for(const [id,count] of [[1328912591,4],[430218952,3]]){
    const b=building(id)
    assert.equal(buildingStyle(b).levels,count,String(id))
    assert.equal(buildingStyle({...b,levels:6}).levels,6)
  }
})
const bundle=await build({entryPoints:['src/buildings.ts'],bundle:true,write:false,format:'esm',platform:'node',
  loader:{'.png':'empty','.webp':'empty','.jpg':'empty'}})
const {buildBuildings}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
for(const lod of [0,1,2])test('the end porticos and observation terrace survive at LOD '+lod,()=>{
  for(const id of [60908477,60908481,163553722]){
    const b=building(id),model=buildBuildings([b],()=>0,lod)
    const {rise,levels}=buildingStyle(b),top=rise*levels+.66
    let crown=0
    model.traverse((m:{isMesh:boolean;geometry:{attributes:{position:{array:Float32Array}}}})=>{
      if(!m.isMesh)return
      const points=m.geometry.attributes.position.array
      assert.ok(points.every(Number.isFinite))
      for(let i=1;i<points.length;i+=3)if(points[i]>top+(id===163553722?6.8:1.6))crown++
    })
    assert.ok(crown>=3,String(id))
  }
})

import {resolvedOutlines} from '../src/outlines.ts'
test('Festival hotel occupies its mapped part once, and yields to a full outline',()=>{
  const list=resolvedOutlines(city.buildings)
  const hotel=list.find(b=>b.id===1489174938)
  assert.ok(hotel)
  assert.equal(resolvedOutlines(list).length,list.length)
  assert.equal(resolvedOutlines([...city.buildings,{...hotel,id:12345}]).length,list.length)
})

test('Glory Alley keeps every mapped transverse walk open between the planted sections',async()=>{
  const {gloryBeds}=await import('../src/gloryPlan.ts')
  const beds=gloryBeds(city)
  assert.equal(beds.length,4)
  for(const {x,z,length,angle} of beds){
    assert.ok(length>7&&length<33)
    for(const road of city.roads.filter(r=>r.id>=556894062&&r.id<=556894066)){
      const [a,b]=road.p
      const dz=(a[1]+b[1])/2-z,dx=(a[0]+b[0])/2-x
      assert.ok(Math.abs(dx*Math.sin(angle)+dz*Math.cos(angle))>length/2+road.w/2)
    }
  }
})
