import assert from 'node:assert/strict'
import test from 'node:test'
import {packedWorld} from './packedWorld.ts'
import {surveyWorld} from './surveyWorld.ts'
import {buildBuildings} from './passageGeometry.mjs'
import {buildingStyle} from '../src/buildingStyle.ts'
import {maharFrontage} from '../src/places/scenery/maharPlan.ts'

test('Sobornyi 41 and 43 keep the theatre stairs and shopfronts out of the traffic lanes',()=>{
  for(const {world} of [packedWorld,surveyWorld]){
    const road=world.city.roads.find(r=>r.id===723264320)!
    const [[x,z],[a,c]]=road.p
    const length=Math.hypot(a-x,c-z),u=(a-x)/length,v=(c-z)/length
    const gap=(px:number,pz:number)=>(pz-z)*u-(px-x)*v-road.w/2
    for(const [id,levels,margin] of [[127596501,3,3],[235264257,5,2]]){
      const b=world.city.buildings.find(b=>b.id===id)!
      assert.equal(maharFrontage(b),b)
      assert.equal(buildingStyle(b).levels,levels)
      for(const lod of [0,1,2] as const){
        const model=buildBuildings([b],world.height,lod,world.doors)
        let nearest=Infinity
        model.traverse(o=>{
          if(!('geometry' in o))return
          const p=o.geometry.getAttribute('position')
          for(let i=0;i<p.count;i++)nearest=Math.min(nearest,gap(p.getX(i),p.getZ(i)))
          o.geometry.dispose()
        })
        assert.ok(nearest>=margin,id+' clearance '+nearest)
      }
    }
    // Keep the adjoining corner sealed and the entire kerb walkable.
    const home=world.city.buildings.find(b=>b.id===235264257)!
    const doors=world.doors.get(home)!
    assert.equal(doors.length,2)
    for(const [i,[x,z]] of [[5226.065,4024.18],[5237.135,4037.26]].entries()){
      const {p,to}=doors[i]
      assert.ok(Math.hypot(p[0]-x,p[1]-z)<.01&&to&&!world.wall(...to,.32))
    }
    const side=world.city.buildings.find(b=>b.id===235264258)!
    for(const i of [0,5])assert.ok(side.p.some(([x,z])=>x===home.p[i][0]&&z===home.p[i][1]))
    for(const [start,end] of [[9,78],[130,171]]){
      for(let d=start;d<end;d+=.25){
        const r=road.w/2+1
        assert.ok(!world.wall(x+d*u-v*r,z+d*v+u*r,.32),'kerb at '+d)
      }
    }
  }
})
