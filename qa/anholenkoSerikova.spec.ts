import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {importSource} from './mount.mjs'
import type {Building,Point} from '../src/types.ts'
import {surveyWorld} from './surveyWorld.ts'

const {A,S,World,batches,buildingStyle,cap,distance,inside,isDrive,nearest,plan,serikova}=await importSource(`
  export {World,distance,inside,isDrive,nearest} from './src/geography.ts'
  export {batches} from './src/masonry.ts'
  export {cap} from './src/roofline.ts'
  export {buildingStyle} from './src/buildingStyle.ts'
  export {place as A} from './src/places/anholenko.ts'
  export {place as S} from './src/places/serikova.ts'
  export * as plan from './src/places/scenery/anholenkoPlan.ts'
  export * as serikova from './src/places/scenery/serikovaPlan.ts'`)
const {city,world}=surveyWorld
const find=(id:number):Building=>world.city.buildings.find((b:Building)=>b.id===id)
const hooks=new Map([...A.buildings,...S.buildings] as [number,{shell:(c:object)=>boolean}][])
const area=(p:Point[])=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-z*a},0))/2

test('three nine-storey towers stand between one-storey shops on Sobornyi 22 to 26 (#226)',()=>{
  assert.deepEqual(plan.towerIds,[127596043,127596057,127596084])
  for(const id of plan.towerIds){
    const tower=find(id),style=buildingStyle(tower)
    assert.equal(style.levels,9)
    assert.equal(tower.height,27.6)
    assert.equal(style.rise*style.levels,27.6)
  }
  for(const id of plan.pavilionIds)assert.equal(buildingStyle(find(id)).levels,1)
})

test('the Koop mansion, the office and the mill keep their mapped ground (#227)',()=>{
  const raw=(id:number)=>area(city.buildings.find((b:Building)=>b.id===id).p)
  const now=(...ids:number[])=>ids.reduce((s,id)=>s+area(find(id).p),0)
  const {mansionId,officeId,greenSiloId,blueHouseId}=serikova
  // The gap between 28 and 30 goes, the gabled bay and the cut corner change little.
  assert.ok(Math.abs(now(mansionId,officeId)-raw(mansionId)+36)<12)
  assert.ok(Math.abs(now(greenSiloId,blueHouseId)-raw(greenSiloId))<3)
  for(const id of hooks.keys())assert.equal(world.city.buildings.filter((b:Building)=>b.id===id).length,1)
})

test('none of them stands on a road and each wall stops the player',()=>{
  for(const id of hooks.keys()){
    const {p}=find(id)
    for(const [i,a] of p.entries()){
      const b=p[(i+1)%p.length],mid:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2]
      assert.ok(world.wall(...mid,.3),`${id} lets people through`)
      for(const e of world.near(...mid).edges)if(isDrive(e.r)&&!e.r.bridge)
        assert.ok(distance(mid,nearest(...mid,e.a,e.b))>e.r.w/2,`${id} stands on road ${e.r.id}`)
    }
  }
})

test('every model is finite, stays near its ground plan and gets lighter with distance',()=>{
  for(const [id,{shell}] of hooks){
    const building=find(id),style=buildingStyle(building),counts:number[]=[]
    const ring=building.p.reduce((s,[x,z],i)=>{const [a,c]=building.p[(i+1)%building.p.length];return s+x*c-z*a},0)>0?building.p.slice().reverse():building.p
    const top=style.rise*style.levels+(style.small?.14:.66)
    for(const lod of [0,1,2]){
      const b=batches()
      assert.equal(shell({b,building,ring,top,y:0,bottom:-1,lod,cap,elevation:()=>0}),true)
      if(id===plan.pavilionIds[0]){
        // This pavilion has no generic shop room. Require the full
        // sign and both full-height door panes in its own shell.
        assert.equal(b.sign.positions.length,'МЕБЛІЙОН'.length*4*3)
        const p=b.glass.positions
        let doors=0
        for(let k=0;k<p.length;k+=12){
          const width=Math.hypot(p[k+3]-p[k],p[k+5]-p[k+2])
          if(Math.abs(width-.84)<.01&&Math.abs(p[k+7]-p[k+1]-2.3)<.01)doors++
        }
        assert.ok(doors>=2,'double glass doors at detail '+lod)
      }
      let triangles=0
      for(const batch of Object.values(b) as {positions:number[];indices:number[]}[]){
        triangles+=batch.indices.length/3
        for(let i=0;i<batch.positions.length;i+=3){
          const [x,y,z]=batch.positions.slice(i,i+3)
          assert.ok(Number.isFinite(x+y+z))
          if(inside(x,z,ring))continue
          const gap=Math.min(...ring.map((a,k)=>distance([x,z],nearest(x,z,a,ring[(k+1)%ring.length]))))
          assert.ok(gap<(id===serikova.greySiloId?9.2:2.8),`${id} reaches ${gap} m out`)
        }
      }
      counts.push(triangles)
    }
    assert.ok(counts[0]>=counts[1]&&counts[1]>counts[2],`${id}: ${counts}`)
    assert.ok(counts[2]<1700&&counts[0]<9000,`${id}: ${counts}`)
  }
})

test('signs over the Bazarna underpass name no Russian chain',()=>{
  const source=readFileSync('src/places/anholenko.ts','utf8')
  const words=[...source.matchAll(/f\.text\('([^']+)'/g)].map(m=>m[1])
  assert.deepEqual(words,['МЕБЛІЙОН','ОДЯГ','ЄВРОСТИЛЬ','SHOPPING','ФАВОРИТ','ВЗУТТЯ'])
})
