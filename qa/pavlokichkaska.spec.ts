import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forecourt,school46,withPavlokichkaska} from '../src/places/scenery/pavlokichkaskaPlan.ts'
import {surveyWorld} from './surveyWorld.ts'
import {importSource} from './mount.mjs'

const {world}=surveyWorld

test('the green school perimeter leaves the approach and a rear service gate open',()=>{
  assert.equal(withPavlokichkaska(world.city),world.city)
  const fence=world.city.details!.filter(r=>r.id.startsWith('campus/46/'))
  assert.equal(fence.length,2)
  assert.ok(fence.every(r=>r.material==='green'&&r.estimated))
  for(let d=.5;d<=23.5;d+=.25){
    for(const s of [-1,0,1])assert.ok(!world.wall(...forecourt(s,d),.32),s+','+d)
  }
  assert.ok(!world.wall(...forecourt(-2.5,-98),1.1))
  for(const [s,d] of [[-10,17.93],[10,18.13],[63,0],[-119,0],[10,-98],[0,-1]]){
    assert.ok(world.wall(...forecourt(s,d),.32),s+','+d)
  }
})

test('school 46 has one recessed street door and three classroom rows at every distance',async()=>{
  const {sample}=await importSource(`
    import {Face} from './src/masonry.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(block,lod){
      const doors=[],rows=new Map(),box=Face.prototype.box,win=Face.prototype.roomWindow
      try{
        Face.prototype.box=function(x,y,w,h,d,t,c,...args){
          if(c===0x49463e&&h===2.48)doors.push([this.x+x*this.u,this.z+x*this.v])
          return box.call(this,x,y,w,h,d,t,c,...args)
        }
        Face.prototype.roomWindow=function(x,y,...args){
          if(Math.abs(this.length-44.5)<.1)rows.set(y,(rows.get(y)??0)+1)
          return win.call(this,x,y,...args)
        }
        const group=buildBuildings([block],()=>0,lod)
        group.traverse(o=>o.geometry?.dispose())
        return {doors,counts:[...rows.values()]}
      }finally{Face.prototype.box=box;Face.prototype.roomWindow=win}
    }`)
  const school=world.city.buildings.find(b=>b.id===school46)!
  assert.equal(school.levels,3)
  for(const lod of [0,1,2]){
    const {doors,counts}=sample(school,lod)
    assert.equal(doors.length,1)
    assert.ok(Math.hypot(doors[0][0]-4045.725,doors[0][1]+4311.375)<.01)
    assert.deepEqual(counts,[12,12,12])
  }
})
