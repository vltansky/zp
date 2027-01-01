import assert from 'node:assert/strict'
import test from 'node:test'
import {distSegSq,inArea} from '../src/planar.ts'
import {roofTop} from '../src/roofTops.ts'
import {shopfronts} from '../src/storefronts.ts'
import {nearStem} from '../src/stemClearance.ts'
import {atb,block,tenant,withLadozkaAtb} from '../src/places/scenery/ladozkaAtb.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'

for(const [source,w] of [['survey',survey],['packed',packedWorld.world]] as const){
  test('Ladozka 26 retains the 2016 stepped shop wing and both drives in '+source,()=>{
    const {city}=w,wing=city.buildings.filter(b=>b.id===atb),home=city.buildings.find(b=>b.id===block)!
    assert.equal(wing.length,1)
    assert.equal(withLadozkaAtb(city),city)
    const b=wing[0]
    assert.equal(roofTop(w,b).style.levels,1)
    assert.equal(roofTop(w,home).style.levels,9)
    assert.deepEqual(b.p.slice(0,2),[home.p[0],home.p[5]])
    assert.deepEqual(b.p[5],[-3061.64,-4133.28])
    assert.equal(b.p.length,12)
    for(const id of [36902132,261411234]){
      const road=city.roads.find(r=>r.id===id)!
      for(let j=1;j<road.p.length;j++)for(const [x,z] of b.p)
        assert.ok(distSegSq(x,z,road.p[j-1],road.p[j])>(road.w/2+.45)**2)
    }
    const [x,z]=b.p[0],u=(b.p[1][0]-x)/44.96,v=(b.p[1][1]-z)/44.96
    const at=(s:number,d:number):[number,number]=>[x+u*s-v*d,z+v*s+u*d]
    for(let s=-9;s<44;s++){
      assert.ok(w.wall(...at(s,6),.32))
      assert.ok(!nearStem(w,...at(s,6),.8))
      assert.ok(!w.wall(...at(s,15),.32))
    }
    const y=w.ground(...at(37.4,13))
    assert.ok(w.ground(...at(37.4,10.8))>y+.5)
    assert.ok(w.wall(...at(37.4,10),.32))
    assert.ok(!w.wall(...at(37.4,11),.32))
  })
}

test('one west-facing shop replaces the apartment shopfront and keeps its 08–22 hours',()=>{
  const {world:w}=packedWorld,city=w.city,b=city.buildings.find(b=>b.id===atb)!
  const apron=city.areas.find(a=>a.id===-atb)!
  const shops=shopfronts.get(b)!
  assert.equal(shops.size,1)
  const row=shops.get(b.p[10])!
  assert.equal(row.length,1)
  assert.ok('node' in row[0].source&&row[0].source.node===tenant)
  assert.ok(!shopfronts.has(city.buildings.find(b=>b.id===block)!))
  for(const node of [4343123590,4343160890])
    assert.equal(city.items.find(i=>i.node===node)?.type,'frontage')
  const roof=roofTop(w,b)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],w.height,lod,w.doors,undefined,(x,z,r)=>w.wall(x,z,r))
    let peak=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
      o.geometry.dispose()
    })
    assert.ok(peak>roof.eaves+.9&&peak<=roof.top)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    if(lod)continue
    const [{x,z,nx,nz,name,row}]=doors
    assert.equal(name,'АТБ')
    assert.equal(row,2)
    assert.ok(nx<-.8&&nz<-.5)
    for(let d=.5;d<=4;d+=.25){
      const a=x+nx*d,c=z+nz*d
      assert.ok(inArea(a,c,apron))
      assert.ok(!w.wall(a,c,.32))
    }
  }
})
