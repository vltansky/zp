import {roofDeck,roofTop} from '../src/roofTops.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packedWorld} from './packedWorld.ts'
import {clockwise} from '../src/storefronts.ts'
import {withChumachenka} from '../src/places/scenery/chumachenka.ts'

test('Chumachenka 15-В is the forest office, 15-Г keeps the courtyard on its south side',()=>{
  const {city}=packedWorld.world
  const office=city.buildings.find(b=>b.id===195056758)!
  assert.equal(office.type,'office')
  assert.equal(office.roof,'hipped')
  assert.equal(roofDeck(office,roofTop(packedWorld.world,office)),undefined)
  assert.equal(city.buildings.find(b=>b.id===195056759)?.levels,9)
  const yard=city.details?.find(d=>d.id==='chumachenka/15g')
  assert.ok(yard?.estimated)
  assert.equal(yard.play?.length,2)
  // The equipment itself is solid. Both approaches and the path between stay open.
  for(const unit of yard.play!)assert.ok(packedWorld.world.wall(unit.x,unit.z,.4))
  for(const [x,z] of [[9439,7700],[9439,7704],[9443,7700]])
    assert.ok(!packedWorld.world.wall(x,z,.4))
  assert.equal(withChumachenka(city).buildings.length,city.buildings.length)
})

test('both rows of gates face the open drive, with solid garage interiors',()=>{
  const world=packedWorld.world
  for(const id of [-33447735101,-33447735102]){
    const row=world.city.buildings.find(b=>b.id===id)!
    assert.equal(clockwise(row.p),row.p)
    assert.deepEqual(row.garageEdges,[0])
    const [[x,z],[a,b]]=row.p
    assert.ok(a<x)
    for(let i=1;i<10;i++){
      const u=x+(a-x)*i/10,v=z+(b-z)*i/10
      assert.ok(world.wall(u,v+3,.25))
      assert.ok(!world.wall(u,v-5,1.2))
    }
  }
})

test('the west end of the garage row reaches the bend without blocking the forest track',()=>{
  const world=packedWorld.world
  for(const x of [9336,9340,9344]){
    assert.ok(world.wall(x,7709,.25))
    assert.ok(!world.wall(x,7701,1.2))
  }
  for(const id of [334477351,947751338]){
    const road=world.city.roads.find(r=>r.id===id)!
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[a,b]=road.p[i]
      const steps=Math.ceil(Math.hypot(a-x,b-z))
      for(let j=0;j<=steps;j++){
        const u=x+(a-x)*j/steps,v=z+(b-z)*j/steps
        if(u>=9324&&u<=9350&&v>=7694&&v<=7716)
          assert.ok(!world.wall(u,v,road.w/2),String(id))
      }
    }
  }
})
