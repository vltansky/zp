import test from 'node:test'
import assert from 'node:assert/strict'
import {surveyWorld} from './surveyWorld.ts'
import {gate,office,plaza,monument} from '../src/places/scenery/refractoryPlan.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

const {world}=surveyWorld
test('both refractory works buildings face the tram and have two office floors',()=>{
  for(const id of [gate,office]){
    const b=world.city.buildings.find(b=>b.id===id)!
    assert.equal(b.type,'office')
    assert.equal(buildingStyle(b).levels,2)
    assert.equal(buildingStyle(b).brick,false)
    const [x,z]=b.p[0],[u,v]=b.p[3]
    assert.ok(v-z>38&&u-x>12)
    const d=Math.hypot(x-u,z-v)
    const at=(out:number)=>world.wall((x+u)/2-(v-z)*out/d,(z+v)/2+(u-x)*out/d,.28)
    assert.ok(at(-1))
    if(id===gate)assert.ok(at(.52))
    assert.ok(!at(1.63))
  }
})

test('the wall, burner and tablet stand in the paved space between buildings',()=>{
  for(const {u,v,width} of monument){
    for(const s of [-.45,0,.45]){
      const p=plaza(u+width*s,v)
      assert.ok(world.wall(...p,.28),p.toString())
    }
  }
  for(let i=-15;i<-9;i++)assert.ok(!world.wall(...plaza(i,6.5),.28))
})
