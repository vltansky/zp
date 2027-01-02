import assert from 'node:assert/strict'
import test from 'node:test'
import {withSingleStoreyServices,lotos} from '../src/places/scenery/singleStoreyServices.ts'
import {visibleFronts} from '../src/storefronts.ts'
import {Player} from '../src/motion.ts'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'

for(const [source,{world}] of [['packed',packedWorld],['survey',surveyWorld]] as const){
  test('Peremohy 57 keeps both stores on the pavilion and the corner clear in '+source,()=>{
    const {city}=world
    const b=city.buildings.find(b=>b.id===lotos.id)!
    const again=withSingleStoreyServices(city)
    assert.equal(again.buildings.filter(b=>b.id===lotos.id).length,1)
    assert.equal(again.areas.filter(a=>a.id===-lotos.id).length,1)
    assert.deepEqual([...visibleFronts(b)!].flatMap(([p,s])=>s.map(t=>[b.p.indexOf(p),t.name])).sort(),
      [[0,'Лотос'],[1,'Для тебе']])
    const block=city.buildings.find(b=>b.id===47497162)!
    assert.ok(![...visibleFronts(block)!.values()].flat().some(s=>s.name==='Для тебе'))
    for(const id of [1455413627,1455413629]){
      const r=city.roads.find(r=>r.id===id)!
      const [x,z]=r.p.find(p=>p[0]===683.7)!
      const [u,v]=r.p.find(p=>p[0]!==x)!
      const length=Math.hypot(u-x,v-z)
      for(let d=0;d<22;d+=.25)assert.ok(!world.wall(x+(u-x)*d/length,z+(v-z)*d/length,.55),id+' '+d)
    }
    for(const lod of [0,1,2] as const){
      const mesh=buildBuildings([b],world.height,lod)
      const doors=mesh.userData.doors??[]
      assert.equal(doors.length,lod?0:2)
      let panes=0,letters=0
      mesh.traverse(o=>{
        if(!('geometry' in o))return
        const count=o.geometry.getAttribute('position').count/4
        if(o.material.name==='glass')panes+=count
        if(o.material.name==='sign')letters+=count
        o.geometry.dispose()
      })
      assert.equal(panes,10)
      assert.ok(letters>=19,String(letters))
      for(const {x,z,nx,nz,name} of doors){
        assert.ok(nx<-.55)
        assert.ok(name==='Лотос'?nz>.7:nz<-.55)
        assert.ok(world.wall(x-nx,z-nz,.28))
        for(let d=.4;d<4;d+=.2)assert.ok(!world.wall(x+d*nx,z+d*nz,.28))
        const player=new Player(world)
        player.place({...city.places[0],p:[x+4*nx,z+4*nz],target:[x,z]})
        for(let i=0;i<150;i++)player.tick(1/60,1,0,false,false,false)
        assert.ok(Math.hypot(player.x-x,player.z-z)<.5)
      }
    }
  })
}
