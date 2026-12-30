import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildingStyle} from '../src/buildingStyle.ts'
import type {City} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'
import {surveyCity} from './surveyCity.ts'
import {importSource} from './mount.mjs'

const city:City=surveyCity
const building=(id:number)=>city.buildings.find(b=>b.id===id)!
test('side streets retain the fourth row at Steelworkers 11 and the three rows behind 179',()=>{
  for(const [id,count] of [[1328912591,4],[430218952,3]]){
    const b=building(id)
    assert.equal(buildingStyle(b).levels,count,String(id))
    assert.equal(buildingStyle({...b,levels:6}).levels,6)
  }
})
const {buildBuildings}=await importSource("export * from './src/buildings.ts'")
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
  assert.equal(resolvedOutlines([...city.buildings,{...hotel,id:12345}]).length,list.length-1) // neither tower nor podium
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

test('Metalurhiv 22 preserves both stone-trimmed windows and uses fine bars only at the near LOD',()=>{
  const world=surveyWorld.world
  const target=world.city.buildings.find(b=>b.id===163559983)!
  const [end,corner]=target.p
  const span=Math.hypot(end[0]-corner[0],end[1]-corner[1])
  const u=(end[0]-corner[0])/span,v=(end[1]-corner[1])/span
  for(const lod of [0,1,2] as const){
    const model=buildBuildings([target],()=>0,lod,world.doors)
    const windows=[{at:1.86,trim:0,bars:0},{at:5.74,trim:0,bars:0}]
    let projecting=0
    model.traverse((mesh:{isMesh:boolean;geometry:{attributes:{position:{array:Float32Array}}}})=>{
      if(!mesh.isMesh)return
      const points=mesh.geometry.attributes.position.array
      for(let i=0;i<points.length;i+=3){
        const x=points[i]-corner[0],z=points[i+2]-corner[1],y=points[i+1]
        const along=x*u+z*v,depth=z*u-x*v
        if(along>.8&&along<8.8&&y>3.2&&y<10&&depth>.58)projecting++
        for(const win of windows){
          if(Math.abs(along-win.at)>.94||y<.72||y>2.92)continue
          if(Math.abs(depth-.114)<.002)win.trim++
          if(Math.abs(depth-.161)<.002)win.bars++
        }
      }
    })
    assert.equal(projecting,0,'wall before first entrance has no projecting balconies')
    for(const win of windows){
      assert.ok(win.trim>=8,`LOD ${lod} keeps trim at ${win.at}`)
      assert.equal(win.bars>=20,lod===0,`LOD ${lod} bars at ${win.at}`)
    }
  }
})

test('Metalurhiv retains textured render on the tower and corner wing at every LOD',()=>{
  for(const id of [163553722,114520204])for(const lod of [0,1,2]){
    const [x,z]=building(id===114520204?1464310031:id).p[0]
    let painted=0
    buildBuildings([building(id)],()=>0,lod).traverse((m:{isMesh:boolean;material:{name:string};geometry:{attributes:{position:{array:Float32Array}}}})=>{
      if(!m.isMesh||m.material.name!=='paint')return
      const p=m.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3)if(Math.hypot(p[i]-x,p[i+2]-z)<8&&p[i+1]>18)painted++
    })
    assert.ok(painted>=2,`${id} LOD ${lod}`)
  }
})
