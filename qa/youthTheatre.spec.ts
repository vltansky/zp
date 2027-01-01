import assert from 'node:assert/strict'
import test from 'node:test'
import {inside} from '../src/planar.ts'
import {riser,tread} from '../src/stairDimensions.ts'
import {nearStem} from '../src/stemClearance.ts'
import {roofTop,roofDeck} from '../src/roofTops.ts'
import {portico,side,stair,theatre} from '../src/places/entrances/youthTheatre.ts'
import {withYouthTheatre} from '../src/places/scenery/youthTheatrePlan.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'

for(const [source,w] of [['survey',survey],['packed',packedWorld.world]] as const){
  test(source+' theatre has a walkable stair and solid columns on both street fronts',()=>{
    const city=w.city,b=city.buildings.find(b=>b.id===theatre)!
    assert.equal(withYouthTheatre(city),city)
    assert.equal(w.approaches.filter(a=>a.buildingId===theatre).length,2)
    for(const [edge,plan] of [[0,portico],[1,side]] as const){
      const [x,z]=b.p[edge+1],[a,c]=b.p[edge],width=Math.hypot(a-x,c-z)
      const u=(a-x)/width,v=(c-z)/width,m=edge?side.center:width/2
      const at=(off:number,d:number):[number,number]=>[x+(m+off)*u-v*d,z+(m+off)*v+u*d]
      for(const s of plan.axes)assert.ok(w.wall(...at(s,plan.depth),.3))
      const paved=city.areas.find(a=>a.id===-theatre-edge)!
      for(let d=.5;d<=18;d+=.25){
        const q=at(0,d)
        assert.ok(inside(...q,paved.p))
        assert.ok(!nearStem(w,...q,.6))
        assert.ok(!w.wall(...q,.32))
      }
      if(edge)continue
      const foot=at(0,stair.landing+stair.count*tread)
      assert.ok(Math.abs(w.ground(...at(0,1))-w.height(...foot)-stair.count*riser)<.01)
      assert.ok(w.wall(...at(0,3),1))
    }
  })
  test(source+' theatre keeps the high pediment and separates front arches from the side entrance',()=>{
    const b=w.city.buildings.find(b=>b.id===theatre)!
    const roof=roofTop(w,b)
    assert.equal(roof.style.levels,2)
    assert.equal(roofDeck(b,roof),undefined)
    const peaks:number[]=[]
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],w.height,lod)
      let peak=-Infinity
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const p=o.geometry.getAttribute('position')
        for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
        o.geometry.dispose()
      })
      peaks.push(peak)
      assert.ok(peak>roof.base+12&&peak<roof.top)
      const doors=mesh.userData.doors??[]
      assert.equal(doors.length,lod?0:4)
      if(lod)continue
      assert.equal(doors.filter(d=>d.nx<-.76&&d.nz<-.63).length,1)
      assert.equal(doors.filter(d=>d.nx>.63&&d.nz<-.76).length,3)
      for(const {x,z,nx,nz,y} of doors){
        assert.ok(Math.abs(y-w.ground(x,z))<.09)
        assert.ok(w.wall(x-nx,z-nz,.32))
        for(let d=.5;d<7;d+=.2)assert.ok(!w.wall(x+nx*d,z+nz*d,.32))
      }
    }
    assert.equal(new Set(peaks).size,1)
  })
}
