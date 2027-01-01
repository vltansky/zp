import assert from 'node:assert/strict'
import test from 'node:test'
import {Player} from '../src/motion.ts'
import {inArea} from '../src/planar.ts'
import {nearStem} from '../src/stemClearance.ts'
import {drawFuelForecourt} from '../src/fuelForecourt.ts'
import {domakha,withDomakha} from '../src/places/scenery/domakha.ts'
import type {Point} from '../src/types.ts'
import {roofTop} from '../src/roofTops.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

for(const [label,{world}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  test('Domakha keeps one shop and an open canopy with two clear pump lanes in '+label,()=>{
    const {city}=world
    const [shop,...others]=city.buildings.filter(b=>b.id===domakha)
    assert.equal(others.length,0)
    assert.deepEqual(shop.p,surveyWorld.city.buildings.find(b=>b.id===domakha)!.p)
    assert.equal(roofTop(world,shop).style.levels,1)
    assert.ok(world.wall(4837,4813,.32))
    const roofs=[...world.cells.values()].flatMap(c=>c.details).filter(d=>d.id==='fuel/'+domakha)
    assert.equal(roofs.length,1)
    assert.equal(withDomakha(city),city)
    const roof=roofs[0].fuel!
    const {angle,p:[x,z],width}=roof,c=Math.cos(angle),s=Math.sin(angle)
    const at=(u:number,v:number):Point=>[x+c*u-s*v,z+s*u+c*v]
    assert.equal(roof.fixtures.filter(f=>f.kind==='pump').length,3)
    for(const f of roof.fixtures)assert.ok(world.wall(...f.p,.32))
    const player=new Player(world)
    const apron=city.areas.find(a=>a.id===-domakha)!
    const through=(a:Point,b:Point,paved:boolean)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],n=Math.ceil(Math.hypot(dx,dz)*4)
      for(let i=0;i<=n;i++){
        const x=a[0]+dx*i/n,z=a[1]+dz*i/n
        assert.ok(player.free(x,z,true,Math.atan2(dx,-dz)),String([x,z]))
        assert.ok(!nearStem(world,x,z,1.1))
        if(paved)assert.ok(inArea(x,z,apron))
      }
    }
    for(const v of [6.9,14.5])through(at(width+5,v),at(-6,v),true)
    const lane=city.roads.find(r=>r.id===859011274)!
    for(let i=1;i<lane.p.length;i++)through(lane.p[i-1],lane.p[i],false)
  })
}

test('the glazed shop faces the pumps and the roof leaves space to drive underneath',()=>{
  const {world}=packedWorld
  const b=world.city.buildings.find(b=>b.id===domakha)!
  const roof=world.city.details!.find(d=>d.id==='fuel/'+domakha)!.fuel!
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([b],world.height,lod),doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:1)
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx>.39&&nz<-.9)
      for(let d=.5;d<=9;d+=.25)assert.ok(!world.wall(x+d*nx,z+d*nz,.32))
    }
    const blocks:number[][]=[]
    drawFuelForecourt({block:(...b:number[])=>blocks.push(b),shadow(){}} as unknown as Parameters<typeof drawFuelForecourt>[0],roof,world.height,lod)
    const [,y,,w,h,d]=blocks[0]
    assert.equal(w,roof.width)
    assert.equal(d,roof.depth)
    assert.ok(y-h/2>=world.height(...roof.p)+4.5)
  }
})
