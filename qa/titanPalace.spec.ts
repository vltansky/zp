import assert from 'node:assert/strict'
import test from 'node:test'
import {distSegSq,inside} from '../src/planar.ts'
import {roofDeck,roofTop} from '../src/roofTops.ts'
import {nearStem} from '../src/stemClearance.ts'
import {riser,tread} from '../src/stairDimensions.ts'
import {palace,stair} from '../src/places/entrances/titanPalace.ts'
import {withTitanPalace} from '../src/places/scenery/titanPalacePlan.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'

for(const [source,w] of [['survey',survey],['packed',packedWorld.world]] as const){
  test(source+' Titan Palace landing stops before the service road and faces Peremohy',()=>{
    const city=w.city,b=city.buildings.find(b=>b.id===palace)!
    assert.equal(withTitanPalace(city),city)
    assert.equal(b.number,'131')
    const road=city.roads.find(r=>r.id===516777767)!
    const [x,z]=b.p[7],[end,corner]=b.p[6],length=Math.hypot(end-x,corner-z)
    const u=(end-x)/length,v=(corner-z)/length
    const at=(s:number,d:number):[number,number]=>[x+u*(length*stair.center+s)-v*d,z+v*(length*stair.center+s)+u*d]
    const toe=stair.landing+stair.count*tread
    for(let s=-stair.width/2;s<=stair.width/2;s+=.25){
      const p=at(s,toe)
      assert.ok(inside(...p,city.areas.find(a=>a.id===-palace)!.p))
      for(let j=1;j<road.p.length;j++)assert.ok(distSegSq(...p,road.p[j-1],road.p[j])>(road.w/2+.3)**2)
    }
    const [a,c]=road.p[2],[e,h]=road.p[3]
    for(let i=0;i<=100;i++)assert.ok(!w.wall(a+(e-a)*i/100,c+(h-c)*i/100,1.05))
    assert.ok(w.wall(...at(0,1),1))
    assert.ok(Math.abs(w.ground(...at(0,1))-w.height(...at(0,toe))-stair.count*riser)<.01)
    for(let d=.5;d<=40;d+=.5){
      const p=at(0,d)
      assert.ok(!nearStem(w,...p,.7))
      assert.ok(!w.wall(...p,.32))
      if(d>8)assert.ok(inside(...p,city.areas.find(a=>a.id===-palace-1)!.p))
    }
  })
  test(source+' Titan Palace retains the high southwest stage and two-level lobby at every LOD',()=>{
    const b=w.city.buildings.find(b=>b.id===palace)!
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
        for(let i=0;i<p.count;i++){
          const y=p.getY(i)
          if(y>roof.eaves+3)assert.ok(p.getX(i)<2933&&p.getZ(i)>1390)
          peak=Math.max(peak,y)
        }
        o.geometry.dispose()
      })
      peaks.push(peak)
      assert.ok(peak>roof.eaves+7&&peak<roof.top)
      const doors=mesh.userData.doors??[]
      assert.equal(doors.length,lod?0:3)
      for(const {x,z,y,nx,nz} of doors){
        assert.ok(nx>.77&&nz>.62)
        assert.ok(Math.abs(y-w.ground(x,z))<.03)
        assert.ok(w.wall(x-nx,z-nz,.32))
        for(let d=.5;d<=12;d+=.25)assert.ok(!w.wall(x+nx*d,z+nz*d,.32))
      }
    }
    assert.equal(new Set(peaks).size,1)
  })
}
