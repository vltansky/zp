import assert from 'node:assert/strict'
import {test} from 'node:test'
import {surveyWorld} from './surveyWorld.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {institutions} from '../src/institutionPlan.ts'
import {schools} from '../src/schoolSites.ts'
import {gymnasium11,gymnasium11Walk} from '../src/edu/oldTown.ts'
import {Player} from '../src/motion.ts'
import {importSource} from './mount.mjs'

const {world}=surveyWorld
test('the only school 11 entrance is at the bevel, with a clear walk through the school fence',()=>{
  const school=world.city.buildings.find(b=>b.id===gymnasium11)!
  assert.equal(schools.get(school.id),11)
  assert.equal(buildingStyle(school).levels,4)
  assert.equal(institutions.get(school)?.front,undefined)
  const doors=world.approaches.filter(a=>a.buildingId===school.id)
  assert.equal(doors.length,1)
  assert.equal(world.city.roads.filter(r=>r.id===gymnasium11Walk.id).length,1)
  const [entry]=doors
  assert.equal(entry.steps?.edge,13)
  const player=new Player(world)
  let last=entry.floor
  for(let d=.56;d<32;d+=.08){
    const x=entry.x-entry.v*d,z=entry.z+entry.u*d
    assert.ok(player.free(x,z,false),'blocked at '+d)
    const y=world.ground(x,z)
    assert.ok(Math.abs(y-last)<.19,'step at '+d+' from '+last+' to '+y)
    last=y
  }
})

test('the four portico columns and one doorway survive all mesh distances',async()=>{
  const {inspect}=await importSource(`
    import {surveyWorld} from './qa/surveyWorld.ts'
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function inspect(id){
      const {world:w}=surveyWorld,b=w.city.buildings.find(b=>b.id===id)
      const box=Face.prototype.box
      try{
        return [0,1,2].map(lod=>{
          const columns=[],doors=[]
          Face.prototype.box=function(x,y,width,h,d,depth,tone,...args){
            if(width===.62&&h>7)columns.push(x)
            if(width===2.76&&h===3.1)doors.push([this.x+x*this.u,this.z+x*this.v,y])
            return box.call(this,x,y,width,h,d,depth,tone,...args)
          }
          const g=buildBuildings([b],w.height,lod,w.doors)
          let vertices=0
          g.traverse(o=>{vertices+=o.geometry?.attributes.position.count??0;o.geometry?.dispose()})
          return {columns,doors,vertices}
        })
      }finally{Face.prototype.box=box}
    }
  `)
  const entry=world.approaches.find(a=>a.buildingId===gymnasium11)!
  for(const {columns,doors,vertices} of inspect(gymnasium11)){
    assert.ok(vertices>0&&vertices<3600,'portico and wings: '+vertices)
    assert.equal(columns.length,4)
    assert.equal(doors.length,1)
    assert.ok(Math.hypot(doors[0][0]-entry.x,doors[0][1]-entry.z,doors[0][2]-entry.floor)<.01)
  }
})
