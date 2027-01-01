import assert from 'node:assert/strict'
import test from 'node:test'
import {inArea,inside} from '../src/planar.ts'
import {nearStem} from '../src/stemClearance.ts'
import {roofTop} from '../src/roofTops.ts'
import {service,withPiskyService} from '../src/places/scenery/piskyService.ts'
import {packedWorld} from './packedWorld.ts'
import {buildBuildings,world as survey} from './passageGeometry.mjs'
import {importSource} from './mount.mjs'

const {world}=packedWorld

test('the packed and survey cities have one workshop, with the same approach from the service lane',()=>{
  const reference=survey.city.buildings.find(b=>b.id===service)!
  for(const w of [survey,world]){
    const halls=w.city.buildings.filter(b=>b.id===service||b.id===93_000_014_478)
    assert.equal(halls.length,1)
    assert.equal(halls[0].id,service)
    assert.deepEqual(halls[0].p,reference.p)
    assert.equal(roofTop(w,halls[0]).style.levels,2)
    assert.equal(withPiskyService(w.city),w.city)
    assert.ok(inside(4929.3,6870.1,halls[0].p),'No. 2 address point')
    const lane=w.city.roads.find(r=>r.id===856966560)!
    for(let i=1;i<lane.p.length;i++){
      const [x,z]=lane.p[i-1],[u,v]=lane.p[i]
      for(let j=0;j<30;j++){
        const a=x+(u-x)*j/30,b=z+(v-z)*j/30
        if(Math.hypot(a-4933,b-6883)<34)assert.ok(!w.wall(a,b,1.25))
      }
    }
  }
})

test('the two workshop doors face the paved forecourt and glass wraps around the corner',()=>{
  const hall=world.city.buildings.find(b=>b.id===service)!
  const apron=world.city.areas.find(a=>a.id===-service)!
  const {eaves}=roofTop(world,hall)
  for(const lod of [0,1,2] as const){
    const mesh=buildBuildings([hall],world.height,lod)
    let peak=-Infinity
    mesh.traverse(o=>{
      if(!('geometry' in o))return
      const p=o.geometry.getAttribute('position')
      for(let i=0;i<p.count;i++)peak=Math.max(peak,p.getY(i))
      o.geometry.dispose()
    })
    assert.ok(Math.abs(peak-eaves)<.01)
    const doors=mesh.userData.doors??[]
    assert.equal(doors.length,lod?0:2)
    for(const {x,z,nx,nz} of doors){
      assert.ok(nx>.68&&nz>.71)
      assert.ok(world.wall(x-nx,z-nz,.32))
      for(let d=.5;d<=6;d+=.25){
        const u=x+nx*d,v=z+nz*d
        assert.ok(inArea(u,v,apron))
        assert.ok(!nearStem(world,u,v,.62))
        assert.ok(!world.wall(u,v,.32))
      }
    }
  }
})

test('only dated signs appear, in order on the long wall',async()=>{
  const {Face,buildBuildings}=await importSource(`
    export {Face} from './src/masonry.ts'
    export {buildBuildings} from './src/buildings.ts'`)
  const b=world.city.buildings.find(v=>v.id===service)!
  const words:string[]=[],walls=new Set<number>()
  const text=Face.prototype.text,pane=Face.prototype.pane
  try{
    Face.prototype.text=function(label:string){
      assert.equal(this.x,b.p[3][0])
      words.push(label)
    }
    Face.prototype.pane=function(){walls.add(this.x)}
    for(const lod of [0,1,2]){
      words.length=0
      walls.clear()
      buildBuildings([b],world.height,lod)
      assert.deepEqual(words,lod===2?[]:['BOSCH','SERVICE','АВТО СЕРВІС','SSANGYONG'])
      assert.deepEqual(walls,new Set([b.p[3][0],b.p[4][0]]))
    }
  }finally{Face.prototype.text=text;Face.prototype.pane=pane}
})
