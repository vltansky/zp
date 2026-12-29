import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {InstancedMesh,Matrix4} from 'three'
import {aprilKioskPoint} from '../src/aprilPlan.ts'
import {enclosures} from '../src/enclosures.ts'
import {distance,nearest,type Cell,type World} from '../src/geography.ts'
import type {Blocker} from '../src/street.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

test('В-195 fence keeps the service road, crossing, sidewalk and kiosk apron open',()=>{
  const city:City=surveyCity
  const road=city.roads.find(r=>r.id===36577543)!
  const lane=city.roads.find(r=>r.id===516076217)!
  const crossing=city.items.find(r=>r.node===13227454606)!
  const w={height:()=>0} as World
  for(const lod of [0,1,2]){
    const blocks:Blocker[]=[]
    const group=enclosures(w,{i:0,j:-3} as Cell,lod,blocks)
    const rail=blocks.filter(([x,z])=>Math.hypot(x-15,z+344)<5)
    if(lod===2){
      assert.equal(rail.length,0)
      continue
    }
    const m=new Matrix4()
    let posts=0
    for(const mesh of group.children)if(mesh instanceof InstancedMesh){
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m)
        const a=m.elements
        if(a[5]>1&&Math.hypot(a[12]-15,a[14]+344)<5)posts++
      }
    }
    assert.equal(posts,4)
    for(let i=30;i<=100;i++){
      const p=aprilKioskPoint(-i/10,4)
      assert.ok(rail.some(([x,z,r])=>distance([x,z],p)<r+.23),'open bay at '+p)
    }
    for(const [x,z] of rail){
      for(const r of [road,lane])assert.ok(distance([x,z],nearest(x,z,r.p[0],r.p[1]))>r.w/2+1.9)
      assert.ok(distance([x,z],crossing.p)>3.5)
    }
    for(let i=15;i<=78;i++)for(const u of [-1,0,1]){
      const p=aprilKioskPoint(u,i/10)
      assert.ok(blocks.every(([x,z,r])=>distance([x,z],p)>r+.31))
    }
  }
})

test('an imported barrier near the inferred railing requires a new location check',()=>{
  const details=JSON.parse(readFileSync('data/details.json','utf8'))
  for(const {kind,id,p} of details){
    if(kind!=='fence'&&kind!=='wall')continue
    for(let i=1;i<p.length;i++)for(let step=3;step<=10;step++){
      const q=aprilKioskPoint(-step,4)
      assert.ok(distance(q,nearest(...q,p[i-1],p[i]))>1.5,'check '+id)
    }
  }
})
