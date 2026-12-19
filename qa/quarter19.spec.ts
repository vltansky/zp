import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import type {City} from '../src/types.ts'
import {quarter19Aprons,quarter19Links} from '../src/quarter19.ts'
import {onPaving} from '../src/pavement.ts'
import {World,nearest,distance} from '../src/geography.ts'
import {finishFor} from '../src/roadFinish.ts'

const city:City=JSON.parse(readFileSync('data/city.json','utf8'))
const world=new World(city)

test('both mapped quarter 19 turnouts use the fitted compacted surface, preserving the through lane',()=>{
  for(const [id,finish] of [[162939764,'asphalt'],[518587600,'compacted'],[518587601,'compacted']] as const){
    const road=world.city.roads.find(r=>r.id===id)!
    assert.equal(finishFor(road),finish)
    assert.deepEqual(road.p,city.roads.find(r=>r.id===id)!.p)
    for(const p of road.p.slice(1,-1))assert.ok(!world.wall(...p,.95))
  }
  assert.equal(finishFor({...world.city.roads.find(r=>r.id===518587600)!,surface:'paving_stones'}),'pavers')
})

test('each quarter 19 apron follows only its reviewed courtyard frontage',()=>{
  for(const [i,id] of [162939770,114432057,162939765].entries()){
    const b=world.city.buildings.find(b=>b.id===id)!
    const {a,b:end,width}=quarter19Aprons[i]
    for(let j=1;j<20;j++){
      const p:[number,number]=[a[0]+(end[0]-a[0])*j/20,a[1]+(end[1]-a[1])*j/20]
      const fromWall=Math.min(...b.p.map((u,k)=>distance(p,nearest(...p,u,b.p[(k+1)%b.p.length]))))
      assert.ok(fromWall<width+.85,`${id}: ${p} is near its own wall`)
      assert.ok(!world.wall(...p,.4)&&onPaving(quarter19Aprons,...p))
    }
  }
})

test('each short join connects a frontage band to the service network',()=>{
  const boundaries=new Set([0,1,3])
  for(const [i,{a,b,width}] of quarter19Links.entries()){
    if(i!==3)assert.ok(onPaving(quarter19Aprons,...a))
    if(boundaries.has(i)){
      const road=world.street(...b,false,true)
      assert.ok(road.d<width&&road.edge?.r.type==='service')
    }
    for(let j=0;j<=20;j++){
      const x=a[0]+(b[0]-a[0])*j/20,z=a[1]+(b[1]-a[1])*j/20
      assert.ok(!world.wall(x,z,.45))
    }
  }
})

test('the two photographed Pivdennoukrainska 11 thresholds share the west wall and the local stair grades',()=>{
  const steps=world.approaches.filter(a=>a.buildingId===162939763&&a.v>.99)
  assert.equal(steps.length,2)
  assert.ok(steps[0].floor-world.height(steps[0].x,steps[0].z)>.49)
  for(const approach of steps){
    const at=(d:number):[number,number]=>[approach.x-approach.v*d,approach.z+approach.u*d]
    assert.ok(Math.abs(world.ground(...at(.5))-approach.floor)<.001)
    assert.ok(!world.wall(...at(.5),.26))
    assert.ok(approach.blocked(...at(.5),.9))
    assert.ok(!approach.blocked(...at(3.5),.9))
  }
})
