import {surveyWorld} from './surveyWorld.ts'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import type {Point} from '../src/types.ts'

const {city,world}=surveyWorld
const district=[163559970,163559972,163559967,163559989,163559990,163559974,163559980,163559982,163559953,
  163559987,163559984,488736974,163559951,163559977,163559985,163559979,163559995,901653412,139902924,139902928,139902931]
const drives=[113812715,379542220,379542268,379542385,529064374,529064375]

function clearWay(p:Point[],offsets:number[],radius:number,id:number){
  for(let k=1;k<p.length;k++){
    const [x,z]=p[k-1],[u,v]=p[k],dx=u-x,dz=v-z,length=Math.hypot(dx,dz)
    const n=Math.ceil(length*4)
    for(let i=0;i<=n;i++)for(const offset of offsets){
      const a=x+dx*i/n-dz*offset/length,b=z+dz*i/n+dx*offset/length
      assert.ok(!world.wall(a,b,radius),`path ${id} at ${a.toFixed(2)},${b.toFixed(2)}`)
    }
  }
}

test('the district keeps all mapped shells, later source pins and access lines',()=>{
  for(const id of district){
    const original=city.buildings.find(b=>b.id===id),model=world.city.buildings.find(b=>b.id===id)
    assert.ok(original&&model)
    assert.deepEqual(model.p,original.p)
    assert.deepEqual(model.entrances,original.entrances)
  }
  for(const id of drives){
    assert.deepEqual(world.city.roads.find(r=>r.id===id),city.roads.find(r=>r.id===id))
  }
})

test('the six recorded courtyard doorways use the two surveyed wings, away from the modern street pin',()=>{
  const a=world.approaches.filter(a=>a.buildingId===163559970)
  assert.equal(a.length,6)
  assert.deepEqual(a.map(x=>x.steps?.edge),[11,11,13,13,13,13])
  for(const door of a){
    const at=(d:number):Point=>[door.x-door.v*d,door.z+door.u*d]
    assert.ok(!world.wall(...at(.46),.4))
    assert.ok(!world.wall(...at(1.77),.4))
  }
  const step=a[0]
  assert.ok(step.steps&&step.steps.count===2)
  const at=(d:number):Point=>[step.x-step.v*d,step.z+step.u*d]
  assert.ok(world.ground(...at(.52))>world.ground(...at(2.03))+.12)
})

test('the glazed 17-A frontage has a traversable stepped entrance',()=>{
  const door=world.approaches.find(a=>a.buildingId===488736974)
  assert.ok(door?.steps)
  assert.equal(door.steps.count,3)
  const at=(d:number):Point=>[door.x-door.v*d,door.z+door.u*d]
  assert.ok(!world.wall(...at(.46),.4))
  assert.ok(world.ground(...at(.54))>=world.ground(...at(3.3))+.23)
})

test('the fitted links reach their existing yard lanes with clearance across the walk',()=>{
  const walks=world.city.roads.filter(r=>r.id<=-120600&&r.id>=-120603)
  assert.equal(walks.length,4)
  for(const {id,p,w} of walks)clearWay(p,[-w*.3,0,w*.3],.4,id)
})

test('the Virnyi doors remain at street level to the right of the OVAL rails',()=>{
  const door=world.approaches.find(a=>a.buildingId===488736974)!
  const at=(u:number,d:number):Point=>[door.x+u*door.u-d*door.v,door.z+u*door.v+d*door.u]
  for(const d of [.7,1,1.5,2,3,4]){
    assert.ok(!world.wall(...at(4.93,d),.4))
    if(d<3.6)assert.ok(world.wall(...at(7,d),.25))
  }
  assert.ok(world.wall(...at(2.32,1.02),.22))
})
